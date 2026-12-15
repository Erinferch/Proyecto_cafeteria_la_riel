#!/usr/bin/env node
/**
 * Merge duplicate users that share the same normalized email (trim + lowercase).
 *
 * Usage:
 *   node scripts/merge-duplicate-users.js --dry-run
 *   node scripts/merge-duplicate-users.js --apply
 *
 * Requires DATABASE_URL env var (or defaults to local dev connection).
 *
 * What it does (apply mode):
 *  - Picks a canonical user per email group (prefers: has password, ADMIN, has google identity, oldest).
 *  - Re-points dependent rows (venta, orden, reporte, auth_identities, auth_tokens) to canonical.
 *  - Merges profile fields (password_hash, email_verified, foto_url, name) into canonical.
 *  - Disables duplicate users and renames their email to free the unique slot.
 *
 * It is SAFE to run --dry-run anytime. --apply makes changes; BACKUP first.
 */

const { Client } = require('pg');

const APPLY = process.argv.includes('--apply');
const DRY = !APPLY;
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:1369@localhost:5432/cafe_riel';

function normEmail(e) {
  return (e || '').trim().toLowerCase();
}

async function main() {
  const c = new Client({ connectionString: DATABASE_URL });
  await c.connect();
  console.log(DRY ? '=== DRY RUN (no changes) ===' : '=== APPLY MODE (will modify data) ===');

  // Find duplicate email groups
  const dupGroups = await c.query(`
    SELECT lower(trim(correo)) AS email_norm, array_agg(id_usuario ORDER BY id_usuario) AS ids, count(*)::int AS n
    FROM usuarios
    GROUP BY lower(trim(correo))
    HAVING count(*) > 1
    ORDER BY n DESC, email_norm
  `);

  if (dupGroups.rows.length === 0) {
    console.log('No duplicate emails found. Nothing to do.');
    await c.end();
    return;
  }

  console.log(`Found ${dupGroups.rows.length} duplicate email group(s).`);

  // Discover tables that reference usuarios(id_usuario) dynamically (besides the ones we know).
  const fkRows = await c.query(`
    SELECT
      tc.table_name AS table_name,
      kcu.column_name AS column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND ccu.table_name = 'usuarios'
      AND ccu.column_name = 'id_usuario'
      AND tc.table_schema = 'public'
    ORDER BY tc.table_name, kcu.column_name
  `);
  const fkRefs = fkRows.rows.filter(r => r.table_name !== 'auth_identities'); // handled explicitly
  console.log('FK references to usuarios(id_usuario):', fkRefs);

  let totalMerged = 0;

  for (const g of dupGroups.rows) {
    const ids = g.ids;
    const { rows: users } = await c.query(
      `SELECT id_usuario, nombre, apellido, correo, rol, estado, email_verified,
              password_hash IS NOT NULL AS has_password, foto_url, created_at
       FROM usuarios WHERE id_usuario = ANY($1::int[]) ORDER BY id_usuario`,
      [ids]
    );
    const { rows: idents } = await c.query(
      `SELECT "userId", provider FROM auth_identities WHERE "userId" = ANY($1::int[])`,
      [ids]
    );
    const hasGoogle = new Set(idents.filter(i => i.provider === 'google').map(i => i.userId));

    // Choose canonical: prefer has password, then ADMIN, then has google identity, then oldest (lowest id)
    const ranked = [...users].sort((a, b) => {
      const score = (u) =>
        (u.has_password ? 1000 : 0) +
        (u.rol === 'ADMIN' ? 100 : 0) +
        (hasGoogle.has(u.id_usuario) ? 10 : 0) +
        (u.estado ? 1 : 0);
      const d = score(b) - score(a);
      if (d !== 0) return d;
      return a.id_usuario - b.id_usuario; // oldest first
    });
    const canonical = ranked[0];
    const dups = ranked.slice(1);

    console.log(`\nEmail: ${g.email_norm}`);
    console.log(`  canonical: id=${canonical.id_usuario} rol=${canonical.rol} has_password=${canonical.has_password} estado=${canonical.estado}`);
    for (const d of dups) {
      console.log(`  duplicate: id=${d.id_usuario} rol=${d.rol} has_password=${d.has_password} estado=${d.estado} -> merge into ${canonical.id_usuario}`);
    }

    if (DRY) continue;

    await c.query('BEGIN');
    try {
      // Merge profile fields into canonical
      for (const d of dups) {
        const patch = {};
        if (!canonical.has_password && d.has_password) {
          // need actual hash
          const { rows: dh } = await c.query('SELECT password_hash FROM usuarios WHERE id_usuario=$1', [d.id_usuario]);
          if (dh[0]?.password_hash) {
            await c.query('UPDATE usuarios SET password_hash=$1 WHERE id_usuario=$2 AND password_hash IS NULL', [dh[0].password_hash, canonical.id_usuario]);
            canonical.has_password = true;
          }
        }
        if (!canonical.email_verified && d.email_verified) {
          await c.query('UPDATE usuarios SET email_verified=true WHERE id_usuario=$1', [canonical.id_usuario]);
          canonical.email_verified = true;
        }
        if (!canonical.foto_url && d.foto_url) {
          await c.query('UPDATE usuarios SET foto_url=$1 WHERE id_usuario=$2 AND foto_url IS NULL', [d.foto_url, canonical.id_usuario]);
          canonical.foto_url = d.foto_url;
        }
        // preserve highest role (ADMIN wins)
        if (canonical.rol !== 'ADMIN' && d.rol === 'ADMIN') {
          await c.query("UPDATE usuarios SET rol='ADMIN' WHERE id_usuario=$1", [canonical.id_usuario]);
          canonical.rol = 'ADMIN';
        }
      }

      // Re-point foreign keys
      for (const d of dups) {
        for (const ref of fkRefs) {
          // Skip the usuarios table itself and auth_identities (handled below)
          if (ref.table_name === 'usuarios') continue;
          const sql = `UPDATE "${ref.table_name}" SET "${ref.column_name}" = $1 WHERE "${ref.column_name}" = $2`;
          const res = await c.query(sql, [canonical.id_usuario, d.id_usuario]);
          if (res.rowCount) console.log(`    moved ${res.rowCount} row(s) in ${ref.table_name}.${ref.column_name} (${d.id_usuario} -> ${canonical.id_usuario})`);
        }

        // Move identities, avoiding conflicts on (provider, provider_user_id) and (userId, provider)
        const { rows: dupIdents } = await c.query('SELECT id, provider, provider_user_id FROM auth_identities WHERE "userId"=$1', [d.id_usuario]);
        for (const ident of dupIdents) {
          const conflict = await c.query(
            'SELECT id FROM auth_identities WHERE "userId"=$1 AND provider=$2',
            [canonical.id_usuario, ident.provider]
          );
          if (conflict.rows.length === 0) {
            await c.query('UPDATE auth_identities SET "userId"=$1 WHERE id=$2', [canonical.id_usuario, ident.id]);
            console.log(`    moved identity ${ident.provider} (${d.id_usuario} -> ${canonical.id_usuario})`);
          } else {
            await c.query('DELETE FROM auth_identities WHERE id=$1', [ident.id]);
            console.log(`    dropped duplicate identity ${ident.provider} for dup user ${d.id_usuario}`);
          }
        }

        // Move tokens
        const tok = await c.query('UPDATE auth_tokens SET "userId"=$1 WHERE "userId"=$2', [canonical.id_usuario, d.id_usuario]);
        if (tok.rowCount) console.log(`    moved ${tok.rowCount} token(s) (${d.id_usuario} -> ${canonical.id_usuario})`);

        // Disable duplicate and free email slot
        await c.query(
          `UPDATE usuarios SET estado=false, correo=$1 WHERE id_usuario=$2`,
          [`merged+${d.id_usuario}-${Date.now()}@cafeariel.local`, d.id_usuario]
        );
        console.log(`    disabled duplicate user ${d.id_usuario}`);
        totalMerged++;
      }

      // Normalize canonical email
      await c.query('UPDATE usuarios SET correo=lower(trim(correo)) WHERE id_usuario=$1', [canonical.id_usuario]);

      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      console.error(`  ERROR merging group ${g.email_norm}:`, e.message);
      throw e;
    }
  }

  console.log(`\nDone. Merged ${totalMerged} duplicate user(s).`);
  if (DRY) console.log('(dry-run: no changes were made)');
  await c.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
