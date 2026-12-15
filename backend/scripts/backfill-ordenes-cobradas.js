"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const typeorm_1 = require("typeorm");
async function main() {
    const ds = new typeorm_1.DataSource({
        type: 'postgres',
        url: process.env.DATABASE_URL || 'postgres://usuario:pass@localhost:5432/cafe_riel',
    });
    await ds.initialize();
    const orders = await ds.query(`SELECT * FROM orden WHERE estado = 'COBRADA' AND id_venta IS NULL`);
    for (const order of orders) {
        const detalles = await ds.query(`SELECT * FROM orden_detalle WHERE id_orden = $1`, [order.id_orden]);
        const result = await ds.query(`INSERT INTO venta (total, metodo_pago, estado, id_usuario, id_orden, cliente)
       VALUES ($1, $2, 'COMPLETADA', $3, $4, $5)
       RETURNING id_venta`, [
            Number(order.total),
            order.metodo_pago || 'EFECTIVO',
            order.id_usuario,
            order.id_orden,
            order.cliente,
        ]);
        const ventaId = result[0].id_venta;
        for (const detalle of detalles) {
            await ds.query(`INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`, [
                ventaId,
                detalle.id_producto,
                detalle.cantidad,
                detalle.precio_unitario,
                detalle.subtotal,
            ]);
        }
        await ds.query(`UPDATE orden SET id_venta = $1 WHERE id_orden = $2`, [ventaId, order.id_orden]);
    }
    await ds.destroy();
}
main().catch((err) => {
    console.error('Error al completar ventas faltantes:', err);
    process.exit(1);
});
