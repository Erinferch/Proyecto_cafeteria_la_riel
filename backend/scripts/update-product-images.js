/*
 * Corrige imágenes rotas/locales y activa únicamente productos elegibles.
 *
 * Dry run:
 *   node scripts/update-product-images.js
 * Aplicar:
 *   node scripts/update-product-images.js --aplicar
 * Incluir productos con precio 0 (no recomendado):
 *   node scripts/update-product-images.js --aplicar --incluir-precio-cero
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const ROOT = path.resolve(__dirname, '..', '..');
const LINKS_FILE = path.join(ROOT, 'CAFE DE LA RIEL', 'Enlace_Imagenes.txt');
const REPORT_FILE = path.join(__dirname, 'reporte_imagenes.csv');
const BACKUP_FILE = path.join(__dirname, 'respaldo_productos_imagenes_disponibilidad.csv');
const PENDING_FILE = path.join(__dirname, 'pendientes_imagenes.txt');
const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || 'w6fmkslv';
const APPLY = process.argv.includes('--aplicar');
const INCLUDE_ZERO = process.argv.includes('--incluir-precio-cero');

const normalize = (v) => String(v || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const optimized = (url) => url.includes('/upload/f_auto,q_auto,w_600/')
  ? url
  : url.replace('/upload/', '/upload/f_auto,q_auto,w_600/');

async function validateUrl(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return { ok: false, reason: 'URL inválida' }; }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com' ||
      !parsed.pathname.startsWith(`/${CLOUD_NAME}/`)) {
    return { ok: false, reason: 'No es Cloudinary autorizado' };
  }
  try {
    let response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
    if (response.status === 405) {
      response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    }
    const type = response.headers.get('content-type') || '';
    return response.status === 200 && type.toLowerCase().startsWith('image/')
      ? { ok: true }
      : { ok: false, reason: `HTTP ${response.status} (${type || 'tipo desconocido'})` };
  } catch (e) {
    return { ok: false, reason: `No responde (${e.name})` };
  }
}

function readLinks() {
  const lines = fs.readFileSync(LINKS_FILE, 'utf8').split(/\r?\n/);
  const links = [];
  for (let i = 0; i < lines.length - 1; i += 1) {
    const label = lines[i].trim().replace(/:\s*$/, '');
    const url = lines[i + 1].trim();
    if (label && /^https?:\/\//i.test(url)) links.push({ label, url, key: normalize(label) });
  }
  return links;
}

// Solo equivalencias evidentes por el nombre del enlace/archivo.
const aliases = new Map([
  ['affogato', 'affogato de cafe'],
  ['expresso', 'expreso'],
  ['leche', 'solo leche'],
  ['infusion de hierba luisa', 'infusion de yerba luisa'],
  ['sandwich de jamon con queso', 'sandwich de jamon y queso'],
  ['queque con helado', 'queque con porcion de helado'],
  ['panqueques con platano y gelatina', 'panqueques con platanos y gelatina'],
  ['panqueques con helado', 'panqueques con platanos gelatina y helado'],
]);

function candidateKeys(product) {
  const key = normalize(product.nom_producto);
  return [key, ...[...aliases.entries()].filter(([, target]) => target === key).map(([source]) => source)];
}

async function main() {
  const links = readLinks();
  const byKey = new Map();
  for (const link of links) {
    if (!byKey.has(link.key)) byKey.set(link.key, []);
    byKey.get(link.key).push(link);
  }
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows: products } = await client.query(`
      SELECT id_producto, nom_producto, precio_producto, imagen, disponible
      FROM producto ORDER BY id_producto
    `);
    const used = new Set();
    const rows = [];

    for (const product of products) {
      const matches = candidateKeys(product).flatMap((key) => byKey.get(key) || []);
      const unique = [...new Map(matches.map((x) => [x.url, x])).values()];
      const safe = unique.length === 1 ? unique[0] : null;
      const validation = safe ? await validateUrl(safe.url) : { ok: false, reason: unique.length ? 'Coincidencia ambigua' : 'Sin link en Cloudinary' };
      const newImage = safe && validation.ok ? optimized(safe.url) : '';
      if (safe && validation.ok) used.add(safe.url);

      const currentValid = product.imagen ? await validateUrl(product.imagen) : { ok: false, reason: 'Vacía' };
      const imageState = newImage
        ? (currentValid.ok ? 'sin cambios (imagen válida)' : 'se actualizará')
        : (unique.length > 1 ? 'ambiguo' : 'sin imagen en Cloudinary');
      const eligible = Boolean(newImage) && Number(product.precio_producto) > 0;
      const availability = eligible
        ? (product.disponible ? 'ya disponible' : 'se marcará disponible')
        : (newImage ? (Number(product.precio_producto) <= 0 ? 'requiere precio' : 'no elegible') : 'sin imagen válida');
      rows.push({
        id: product.id_producto,
        producto: product.nom_producto,
        actual: product.imagen || '',
        nueva: newImage,
        imagenEstado: imageState,
        disponibilidad: availability,
        precio: product.precio_producto,
        disponible: product.disponible,
        updateImage: imageState === 'se actualizará',
        updateAvailable: eligible && !product.disponible,
      });
    }

    for (const link of links) {
      if (!used.has(link.url)) rows.push({
        id: '', producto: link.label, actual: '', nueva: '',
        imagenEstado: 'link sin producto coincidente',
        disponibilidad: 'pendiente', precio: '', disponible: '',
        updateImage: false, updateAvailable: false,
      });
    }

    const header = ['id_producto', 'producto', 'imagen_actual', 'imagen_nueva', 'estado_imagen', 'estado_disponibilidad', 'precio', 'disponible'];
    fs.writeFileSync(REPORT_FILE, `${header.join(',')}\n${rows.map((r) => [
      r.id, r.producto, r.actual, r.nueva, r.imagenEstado, r.disponibilidad, r.precio, r.disponible,
    ].map(csv).join(',')).join('\n')}\n`);
    const pending = rows.filter((r) => !['sin cambios (imagen válida)', 'se actualizará'].includes(r.imagenEstado) || r.disponibilidad === 'requiere precio');
    fs.writeFileSync(PENDING_FILE, pending.map((r) => `${r.producto} — ${r.imagenEstado}; ${r.disponibilidad}`).join('\n') + (pending.length ? '\n' : 'No hay pendientes.\n'));

    console.table(rows.map((r) => ({
      ID: r.id, Producto: r.producto,
      'Imagen actual': r.actual ? 'existente' : 'vacía',
      'Imagen nueva': r.nueva || '—',
      Estado: `${r.imagenEstado}; ${r.disponibilidad}`,
    })));

    if (!APPLY) {
      console.log(`\nDRY RUN: imágenes a corregir: ${rows.filter((r) => r.updateImage).length}; disponibilidad a activar: ${rows.filter((r) => r.updateAvailable).length}.`);
      console.log(`Reporte: ${REPORT_FILE}`);
      console.log(`Pendientes: ${PENDING_FILE}`);
      return;
    }

    fs.writeFileSync(BACKUP_FILE, `id_producto,nom_producto,imagen,disponible\n${
      products.map((p) => [p.id_producto, p.nom_producto, p.imagen || '', p.disponible].map(csv).join(',')).join('\n')}\n`);
    await client.query('BEGIN');
    let images = 0; let activated = 0;
    for (const row of rows.filter((r) => r.id && r.updateImage)) {
      await client.query('UPDATE producto SET imagen = $1 WHERE id_producto = $2', [row.nueva, row.id]);
      images += 1;
    }
    for (const row of rows.filter((r) => r.id && r.updateAvailable && (INCLUDE_ZERO || Number(row.precio) > 0))) {
      await client.query('UPDATE producto SET disponible = TRUE WHERE id_producto = $1', [row.id]);
      activated += 1;
    }
    await client.query('COMMIT');
    console.log(`\nAplicados: ${images} imágenes, ${activated} activaciones.`);
    console.log(`Respaldo: ${BACKUP_FILE}`);
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((e) => { console.error(`ERROR: ${e.message}`); process.exitCode = 1; });
