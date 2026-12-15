/*
 * Actualiza precios desde CAFE DE LA RIEL/Precios.txt.
 * Los productos marcados "(Sin precio)" permanecen en 0.
 * Uso: node scripts/update-product-prices.js
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const ROOT = path.resolve(__dirname, '..', '..');
const SOURCE = path.join(ROOT, 'CAFE DE LA RIEL', 'Precios.txt');
const BACKUP = path.join(__dirname, 'respaldo_precios_antes_actualizacion.csv');
const REPORT = path.join(__dirname, 'reporte_precios.csv');

const n = (v) => String(v || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const prices = new Map([
  ['capuchino', 18], ['expreso', 16], ['affogato de cafe', 18], ['capuchino helado', 18],
  ['cafe destilado', 7], ['chocolate', 7], ['sultana', 7], ['te', 7], ['te verde', 7],
  ['cafe con leche', 9], ['chocolate con leche', 9], ['manzanilla con leche', 9],
  ['te con leche', 9], ['solo leche', 9],
  ['infusion de durazno', 7], ['infusion de pina', 7], ['infusion de trimate', 7],
  ['infusion de manzanilla', 7], ['infusion de anis', 7], ['infusion de cedron', 7],
  ['infusion de naranja', 7], ['infusion de toronja', 7], ['infusion de flor de jamaica', 7],
  ['jugo de durazno con leche', 11], ['jugo de frutilla con leche', 11],
  ['jugo de mango con leche', 11], ['jugo de arandanos con leche', 11],
  ['jugo de papaya con leche', 11], ['jugo de platano con leche', 11],
  ['jugo de pina con leche', 11],
  ['jugo de limon con agua', 8], ['jugo de lima con agua', 8],
  ['jugo de naranja con agua', 8], ['jugo de manzana verde con agua', 8],
  ['energetico pepino apio limon y manzana', 13],
  ['energetico pina remolacha y curcuma', 13],
  ['energetico naranja espinaca y curcuma', 13],
  ['energetico papaya linaza y avena', 13],
  ['energetico arandanos platano y avena', 13],
  ['energetico platano fresas y wilcaparu', 13],
  ['energetico papaya platano y kanawa', 13],
  ['energetico manzana fresas y avena', 13],
  ['sandwich de jamon y queso', 9], ['sandwich de pollo', 8],
  ['sandwich de carne molida', 8], ['sandwich de palta', 8],
  ['sandwich de huevo', 8], ['sandwich de carne fria', 7],
  ['pan tostado con mantequilla', 5], ['pan tostado con mermelada', 5],
  ['pan tostado con dulce de leche', 5], ['pan con mantequilla', 4],
  ['pan con mermelada', 4], ['pan con dulce de leche', 4],
  ['queque con porcion de helado', 7], ['queque de naranja', 5],
  ['queque de limon', 5], ['queque de chocolate', 5], ['queque de choclo', 5],
  ['queque de coco', 5], ['queque de platano', 5],
  ['panqueques con dulce de leche', 9],
  ['panqueques con platanos y gelatina', 12],
  ['panqueques con platanos gelatina y helado', 14],
  ['frappe de oreo', 17], ['frappe de moca cafe', 16], ['frappe de frutilla', 16],
  ['frappe de mango', 17], ['frappe de limon', 16],
]);

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query('SELECT id_producto, nom_producto, precio_producto FROM producto ORDER BY id_producto');
    fs.writeFileSync(BACKUP, `id_producto,nom_producto,precio_producto\n${
      rows.map((r) => [r.id_producto, r.nom_producto, r.precio_producto].map(csv).join(',')).join('\n')}\n`);
    const report = [];
    await client.query('BEGIN');
    for (const product of rows) {
      const key = n(product.nom_producto);
      const price = prices.get(key);
      const status = price === undefined
        ? 'sin precio en Precios.txt'
        : Number(product.precio_producto) === price ? 'sin cambios' : 'se actualizará';
      report.push([product.id_producto, product.nom_producto, product.precio_producto, price ?? '', status]);
      if (price !== undefined && Number(product.precio_producto) !== price) {
        await client.query('UPDATE producto SET precio_producto = $1 WHERE id_producto = $2', [price, product.id_producto]);
      }
    }
    await client.query('COMMIT');
    fs.writeFileSync(REPORT, `id_producto,producto,precio_anterior,precio_nuevo,estado\n${
      report.map((r) => r.map(csv).join(',')).join('\n')}\n`);
    console.table(report.map((r) => ({ ID: r[0], Producto: r[1], Antes: r[2], Nuevo: r[3] || '0', Estado: r[4] })));
    console.log(`Actualización completada. Respaldo: ${BACKUP}`);
    console.log(`Reporte: ${REPORT}`);
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    throw e;
  } finally {
    await client.end();
  }
}
main().catch((e) => { console.error(`ERROR: ${e.message}`); process.exitCode = 1; });
