import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { Producto } from '../productos/producto.entity';
import { validarStockParaCantidades } from '../common/validarStock';
import { DetalleVenta } from './detalle-venta.entity';
import { Venta } from './venta.entity';
import { CrearVentaDto } from './ventas.dto';

const redondear = (n: number) => Math.round(n * 100) / 100;

export interface ContextoVenta {
  id_orden?: number | null;
  cliente?: string | null;
}

@Injectable()
export class VentasService {
  constructor(@InjectRepository(Venta) private repo: Repository<Venta>, private ds: DataSource) {}

  // ADMIN ve todas; EMPLEADO solo las suyas
  listar(user: AuthUser, fecha?: string, metodo_pago?: string) {
    const where: any = {};
    if (fecha) where.fecha = fecha;
    if (metodo_pago) where.metodo_pago = metodo_pago;
    if (user.rol !== 'ADMIN') where.id_usuario = user.id;
    return this.repo.find({
      where,
      relations: { usuario: true, detalles: { producto: true } },
      order: { id_venta: 'DESC' },
    });
  }

  async obtener(id: number, user: AuthUser) {
    const v = await this.repo.findOne({
      where: { id_venta: id },
      relations: { usuario: true, detalles: { producto: true } },
    });
    if (!v) throw new NotFoundException('Venta no encontrada');
    if (user.rol !== 'ADMIN' && v.id_usuario !== user.id)
      throw new ForbiddenException('No tienes permiso para ver esta venta');
    return v;
  }

  // Crea la venta dentro de la transacción indicada por el llamador.
  // `precios` conserva el precio congelado de la orden (nunca viene del cliente).
  async crearConManager(
    m: EntityManager,
    dto: CrearVentaDto,
    user: AuthUser,
    precios?: Map<number, number>,
    contexto?: ContextoVenta,
  ) {
    const cant = new Map<number, number>();
    for (const it of dto.items) cant.set(it.id_producto, (cant.get(it.id_producto) ?? 0) + it.cantidad);

    const prods = await m.find(Producto, { where: { id_producto: In([...cant.keys()]) } });
    if (prods.length !== cant.size) throw new BadRequestException('Algún producto no existe');
    const noDisp = prods.find((p) => !p.disponible);
    if (noDisp) throw new BadRequestException(`"${noDisp.nom_producto}" no está disponible`);

    // Validar stock antes de descontar
    await validarStockParaCantidades(m, cant);

    // El precio se toma de la base de datos (o del snapshot de la orden), nunca del cliente
    let total = 0;
    const lineas = prods.map((p) => {
      const q = cant.get(p.id_producto)!;
      const precio = redondear(Number(precios?.get(p.id_producto) ?? p.precio_producto));
      const subtotal = redondear(precio * q);
      total += subtotal;
      return { p, q, precio, subtotal };
    });

    const venta = await m.save(
      Venta,
      m.create(Venta, {
        total: redondear(total),
        metodo_pago: dto.metodo_pago,
        id_usuario: user.id,
        id_orden: contexto?.id_orden ?? null,
        cliente: contexto?.cliente ?? null,
      }),
    );

    for (const l of lineas) {
      await m.save(
        DetalleVenta,
        m.create(DetalleVenta, {
          id_venta: venta.id_venta,
          id_producto: l.p.id_producto,
          cantidad: l.q,
          precio_unitario: l.precio,
          subtotal: l.subtotal,
        }),
      );
      // Descontar insumos (el stock nunca baja de 0)
      await m.query(
        `UPDATE insumo i SET stock_actual = GREATEST(i.stock_actual - r.cantidad * $2, 0)
         FROM receta r WHERE r.id_insumo = i.id_insumo AND r.id_producto = $1`, [l.p.id_producto, l.q],
      );
    }
    return venta;
  }

  // Anula la venta y devuelve los insumos al stock, dentro de la transacción indicada.
  async anularConManager(m: EntityManager, idVenta: number) {
    const v = await m.findOne(Venta, {
      where: { id_venta: idVenta },
      lock: { mode: 'pessimistic_write' },
    });
    if (!v) throw new NotFoundException('Venta no encontrada');
    if (v.estado === 'ANULADA') throw new BadRequestException('La venta ya está anulada');
    await m.update(Venta, idVenta, { estado: 'ANULADA' });
    await m.query(
      `UPDATE insumo i SET stock_actual = i.stock_actual + x.devolver
       FROM (SELECT r.id_insumo, SUM(r.cantidad * d.cantidad) AS devolver
               FROM detalle_venta d JOIN receta r ON r.id_producto = d.id_producto
              WHERE d.id_venta = $1 GROUP BY r.id_insumo) x
      WHERE i.id_insumo = x.id_insumo`, [idVenta],
    );
  }
}
