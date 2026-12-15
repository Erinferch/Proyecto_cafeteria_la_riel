import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { CrearReporteDto } from './reportes.dto';
import { Reporte } from './reporte.entity';

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' });

@Injectable()
export class ReportesService {
  constructor(@InjectRepository(Reporte) private repo: Repository<Reporte>, @InjectDataSource() private ds: DataSource) {}

  // ----- Observaciones de insumos -----
  listarObservaciones(user: AuthUser, estado?: string) {
    const where: any = {};
    if (estado) where.estado = estado;
    if (user.rol !== 'ADMIN') where.id_usuario = user.id;
    return this.repo.find({ where, order: { fec_reporte: 'DESC' } });
  }

  async crearObservacion(dto: CrearReporteDto, user: AuthUser) {
    const r = await this.repo.save(this.repo.create({ ...dto, id_usuario: user.id }));
    return this.repo.findOneByOrFail({ id_reporte: r.id_reporte });
  }

  async cambiarEstado(id: number, estado: string) {
    const r = await this.repo.findOneBy({ id_reporte: id });
    if (!r) throw new NotFoundException('Reporte no encontrado');
    await this.repo.update(id, { estado });
    return this.repo.findOneByOrFail({ id_reporte: id });
  }

  // ----- Estadísticas -----
  async ventasDiarias(fecha?: string) {
    const f = fecha ?? hoy();
    const [r] = await this.ds.query(
      `SELECT COALESCE(SUM(total),0) AS total_dia,
              COALESCE(SUM(total) FILTER (WHERE metodo_pago='EFECTIVO'),0) AS efectivo,
              COALESCE(SUM(total) FILTER (WHERE metodo_pago='QR'),0) AS qr,
              COUNT(*)::int AS cantidad_ventas
         FROM venta WHERE fecha = $1 AND estado = 'COMPLETADA'`, [f]);
    return { fecha: f, ...r };
  }

  ventasRango(desde: string, hasta: string) {
    return this.ds.query(
      `SELECT fecha, SUM(total) AS total, COUNT(*)::int AS ventas,
              COALESCE(SUM(total) FILTER (WHERE metodo_pago='EFECTIVO'),0) AS efectivo,
              COALESCE(SUM(total) FILTER (WHERE metodo_pago='QR'),0) AS qr
         FROM venta WHERE fecha BETWEEN $1 AND $2 AND estado = 'COMPLETADA' GROUP BY fecha ORDER BY fecha`, [desde, hasta]);
  }

  productosMasVendidos(limite = 10) {
    return this.ds.query(
      `SELECT p.id_producto, p.nom_producto, SUM(d.cantidad)::int AS unidades, SUM(d.subtotal) AS ingresos
         FROM detalle_venta d JOIN venta v ON v.id_venta = d.id_venta AND v.estado = 'COMPLETADA'
         JOIN producto p ON p.id_producto = d.id_producto
        GROUP BY p.id_producto, p.nom_producto ORDER BY unidades DESC LIMIT $1`, [limite]);
  }

  // stock_actual <= stock_minimo -> por agotarse; stock_actual = 0 -> agotado
  insumosCriticos() {
    return this.ds.query(
      `SELECT id_insumo, nom_insumo, unidad_medida, stock_actual, stock_minimo,
              CASE WHEN stock_actual = 0 THEN 'AGOTADO' ELSE 'POR_AGOTARSE' END AS situacion
         FROM insumo WHERE activo AND stock_actual <= stock_minimo ORDER BY stock_actual`);
  }

  async ventasDiariasPdf(fecha?: string) {
    const f = fecha ?? hoy();
    const diario = await this.ventasDiarias(f);
    const top = await this.productosMasVendidos(10);
    const criticos = await this.insumosCriticos();

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));

    const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

    // Header
    doc.rect(0, 0, doc.page.width, 90).fill('#3B2414');
    doc.fillColor('#F5EFE6').fontSize(22).font('Helvetica-Bold').text('El Café de la Riel', 40, 28);
    doc.fontSize(11).font('Helvetica').fillColor('#E8DDD0').text('Reporte diario de ventas - Rendición de cuentas', 40, 56);
    doc.fillColor('#2C1A0E');

    doc.moveDown(3);
    doc.fontSize(12).font('Helvetica-Bold').text(`Fecha: ${f}`, 40, 110);
    doc.font('Helvetica').fontSize(10).fillColor('#5A4636').text(`Generado: ${new Date().toLocaleString('es-BO')}`, 40, 128);

    // Summary boxes
    const y0 = 155;
    const boxes = [
      { label: 'Total vendido', value: `Bs ${Number(diario.total_dia).toFixed(2)}` },
      { label: 'Efectivo', value: `Bs ${Number(diario.efectivo).toFixed(2)}` },
      { label: 'QR', value: `Bs ${Number(diario.qr).toFixed(2)}` },
      { label: 'N° ventas', value: String(diario.cantidad_ventas) },
    ];
    const bw = 120; const gap = 10;
    boxes.forEach((b, i) => {
      const x = 40 + i * (bw + gap);
      doc.roundedRect(x, y0, bw, 58, 6).fillAndStroke('#F8F3EE', '#D8C7B5');
      doc.fillColor('#6F4E37').fontSize(9).font('Helvetica').text(b.label, x + 10, y0 + 10, { width: bw - 20 });
      doc.fillColor('#2C1A0E').fontSize(14).font('Helvetica-Bold').text(b.value, x + 10, y0 + 28, { width: bw - 20 });
    });

    // Top products table
    let y = y0 + 85;
    doc.fillColor('#3B2414').fontSize(13).font('Helvetica-Bold').text('Productos más vendidos', 40, y);
    y += 20;
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#5A4636');
    doc.text('Producto', 40, y); doc.text('Unidades', 320, y, { width: 70, align: 'right' }); doc.text('Ingresos (Bs)', 400, y, { width: 100, align: 'right' });
    y += 14;
    doc.moveTo(40, y).lineTo(515, y).strokeColor('#D8C7B5').stroke();
    y += 6;
    doc.font('Helvetica').fillColor('#2C1A0E');
    if (!top.length) {
      doc.text('Sin ventas registradas en el periodo.', 40, y); y += 16;
    } else {
      for (const t of top as any[]) {
        if (y > 720) { doc.addPage(); y = 40; }
        doc.text(String(t.nom_producto), 40, y, { width: 270 });
        doc.text(String(t.unidades), 320, y, { width: 70, align: 'right' });
        doc.text(Number(t.ingresos).toFixed(2), 400, y, { width: 100, align: 'right' });
        y += 16;
      }
    }

    // Critical supplies
    y += 14;
    if (y > 680) { doc.addPage(); y = 40; }
    doc.fillColor('#3B2414').fontSize(13).font('Helvetica-Bold').text('Insumos en alerta', 40, y);
    y += 20;
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#5A4636');
    doc.text('Insumo', 40, y); doc.text('Stock', 300, y, { width: 80, align: 'right' }); doc.text('Mínimo', 390, y, { width: 60, align: 'right' }); doc.text('Estado', 460, y, { width: 60 });
    y += 14; doc.moveTo(40, y).lineTo(515, y).strokeColor('#D8C7B5').stroke(); y += 6;
    doc.font('Helvetica').fillColor('#2C1A0E');
    if (!criticos.length) {
      doc.text('Sin insumos en alerta.', 40, y); y += 16;
    } else {
      for (const c of criticos as any[]) {
        if (y > 720) { doc.addPage(); y = 40; }
        doc.text(String(c.nom_insumo), 40, y, { width: 250 });
        doc.text(String(c.stock_actual), 300, y, { width: 80, align: 'right' });
        doc.text(String(c.stock_minimo), 390, y, { width: 60, align: 'right' });
        doc.text(String(c.situacion), 460, y, { width: 60 });
        y += 16;
      }
    }

    // Footer
    const footerY = doc.page.height - 50;
    doc.moveTo(40, footerY - 10).lineTo(515, footerY - 10).strokeColor('#D8C7B5').stroke();
    doc.fontSize(9).fillColor('#7A6A5A').font('Helvetica').text('Café La Riel — Reporte generado automáticamente por el sistema.', 40, footerY, { align: 'center', width: 475 });

    doc.end();
    return done;
  }
}
