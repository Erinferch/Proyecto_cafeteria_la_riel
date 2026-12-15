import 'reflect-metadata';
import { DataSource } from 'typeorm';

async function main() {
  const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL || 'postgres://usuario:pass@localhost:5432/cafe_riel',
  });
  await ds.initialize();

  // Órdenes en COBRADA que aún no tienen venta (backfill de datos viejos).
  const orders = await ds.query(
    `SELECT * FROM orden WHERE estado = 'COBRADA' AND id_venta IS NULL`,
  );

  for (const order of orders) {
    const detalles = await ds.query(
      `SELECT * FROM orden_detalle WHERE id_orden = $1`,
      [order.id_orden],
    );

    const fecha = order.fec_creacion ? String(order.fec_creacion).slice(0, 10) : undefined;
    const hora = order.fec_creacion ? String(order.fec_creacion).slice(11, 19) : undefined;
    const metodo = order.metodo_pago || 'EFECTIVO';
    const horaCompleta = hora ?? '00:00:00';

    const result = await ds.query(
      `INSERT INTO venta (fecha, hora, total, metodo_pago, estado, id_usuario, id_orden, cliente)
       VALUES ($1, $2, $3, $4, 'COMPLETADA', $5, $6, $7)
       RETURNING id_venta`,
      [
        fecha ?? new Date().toISOString().slice(0, 10),
        horaCompleta,
        Number(order.total),
        metodo,
        order.id_usuario,
        order.id_orden,
        order.cliente,
      ],
    );

    const ventaId = result[0].id_venta;
    for (const detalle of detalles) {
      await ds.query(
        `INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario, subtotal)
         VALUES ($1, $2, $3, $4, $5)`,
        [ventaId, detalle.id_producto, detalle.cantidad, detalle.precio_unitario, detalle.subtotal],
      );
    }

    await ds.query(
      `UPDATE orden
       SET id_venta = $1,
           metodo_pago = $2,
           fecha_cobro = CASE WHEN $3 IS NULL THEN NULL ELSE $3::timestamp END
       WHERE id_orden = $4`,
      [ventaId, metodo, fecha ? `${fecha}T${horaCompleta}` : null, order.id_orden],
    );
  }

  await ds.destroy();
}

main().catch((err) => {
  console.error('Error al completar ventas faltantes:', err);
  process.exit(1);
});
