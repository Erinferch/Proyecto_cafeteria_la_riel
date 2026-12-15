import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { Producto } from '../productos/producto.entity';
import { validarStockParaCantidades } from '../common/validarStock';
import { VentasService } from '../ventas/ventas.service';
import { CobrarOrdenDto, CrearOrdenDto } from './ordenes.dto';
import { OrdenDetalle } from './orden-detalle.entity';
import { Orden } from './orden.entity';

const redondear = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class OrdenesService {
  constructor(
    @InjectRepository(Orden) private repo: Repository<Orden>,
    private ds: DataSource,
    private ventas: VentasService,
  ) {}

  // La cola es compartida: todos los usuarios ven las órdenes del servicio.
  // Sin filtros devuelve las órdenes abiertas + las cerradas de hoy.
  listar(estado?: string, fecha?: string) {
    const qb = this.repo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.usuario', 'u')
      .leftJoinAndSelect('o.detalles', 'd')
      .leftJoinAndSelect('d.producto', 'p')
      .orderBy('o.fec_creacion', 'DESC')
      .take(200);

    if (estado) qb.andWhere('o.estado = :estado', { estado });
    if (fecha) qb.andWhere('o.fec_creacion::date = :fecha', { fecha });
    if (!estado && !fecha) {
      qb.andWhere(
        `(o.estado IN ('PENDIENTE', 'POR_COBRAR') OR o.fec_creacion::date = CURRENT_DATE)`,
      );
    }

    return qb.getMany();
  }

  async obtener(id: number) {
    const o = await this.repo.findOne({
      where: { id_orden: id },
      relations: { usuario: true, detalles: { producto: true } },
    });
    if (!o) throw new NotFoundException('Orden no encontrada');
    return o;
  }

  // Crea la orden con los precios de la base de datos (nunca los del cliente).
  // Valida precio > 0 y stock de insumos antes de guardar.
  async crear(dto: CrearOrdenDto, user: AuthUser) {
    const id = await this.ds.transaction(async (m) => {
      const cant = new Map<number, number>();
      for (const it of dto.items) cant.set(it.id_producto, (cant.get(it.id_producto) ?? 0) + it.cantidad);

      const prods = await m.find(Producto, { where: { id_producto: In([...cant.keys()]) } });
      if (prods.length !== cant.size) throw new BadRequestException('Algún producto no existe');

      for (const p of prods) {
        if (!p.disponible) throw new BadRequestException(`"${p.nom_producto}" no está disponible`);
        if (Number(p.precio_producto) <= 0)
          throw new BadRequestException(`El producto "${p.nom_producto}" debe tener un precio mayor a 0`);
      }

      // Stock de insumos según la receta y las cantidades pedidas
      await validarStockParaCantidades(m, cant);

      const total = prods.reduce(
        (t, p) => t + redondear(Number(p.precio_producto) * cant.get(p.id_producto)!),
        0,
      );

      const orden = await m.save(
        Orden,
        m.create(Orden, {
          cliente: dto.cliente?.trim() || null,
          nota: dto.nota?.trim() || null,
          total: redondear(total),
          id_usuario: user.id,
        }),
      );

      for (const p of prods) {
        const cantidad = cant.get(p.id_producto)!;
        const precio = Number(p.precio_producto);
        await m.save(
          OrdenDetalle,
          m.create(OrdenDetalle, {
            id_orden: orden.id_orden,
            id_producto: p.id_producto,
            cantidad,
            precio_unitario: precio,
            subtotal: redondear(precio * cantidad),
          }),
        );
      }

      return orden.id_orden;
    });

    return this.obtener(id);
  }

  // Cambia el estado permitido por el flujo:
  // PENDIENTE -> POR_COBRAR (botón "Marcar por cobrar")
  // cualquier estado abierto -> ANULADA
  // Si se anula una orden ya cobrada, se revierte la venta y el stock en la misma transacción.
  async cambiarEstado(id: number, estado: string, user: AuthUser) {
    return this.ds.transaction(async (m) => {
      const orden = await m.getRepository(Orden).findOne({
        where: { id_orden: id },
        relations: { usuario: true, detalles: { producto: true } },
        lock: { mode: 'pessimistic_write' },
      });
      if (!orden) throw new NotFoundException('Orden no encontrada');

      if (estado === 'ANULADA') {
        if (orden.estado === 'COBRADA' && orden.id_venta) {
          if (user.rol !== 'ADMIN')
            throw new ForbiddenException('Solo el administrador puede anular una orden cobrada');
        } else if (user.rol !== 'ADMIN' && orden.id_usuario !== user.id) {
          throw new ForbiddenException('Solo el administrador puede anular esta orden');
        }
        // Si la orden ya fue cobrada, revierte la venta (y el stock) antes de anularla.
        if (orden.estado === 'COBRADA' && orden.id_venta) {
          await this.ventas.anularConManager(m, orden.id_venta);
        }
      }

      if (orden.estado === 'ANULADA') throw new BadRequestException('La orden ya está anulada');
      if (orden.estado === 'COBRADA' && estado !== 'ANULADA')
        throw new BadRequestException('La orden ya fue cobrada');
      if (estado === 'POR_COBRAR' && orden.estado !== 'PENDIENTE')
        throw new BadRequestException('Solo se puede marcar por cobrar una orden pendiente');
      if (estado === 'PENDIENTE' && orden.estado !== 'PENDIENTE')
        throw new BadRequestException('Solo se puede volver a pendiente una orden pendiente');

      const actualizacion: Partial<Orden> = { estado };
      if (estado === 'ANULADA') {
        actualizacion.id_venta = null;
        actualizacion.metodo_pago = null;
        actualizacion.fecha_cobro = null;
      }
      await m.update(Orden, orden.id_orden, actualizacion);
      Object.assign(orden, actualizacion);
      return orden;
    });
  }

  // Cobra la orden: genera la venta (descuenta insumos) y la cierra,
  // todo en una sola transacción.
  async cobrar(id: number, dto: CobrarOrdenDto, user: AuthUser) {
    return this.ds.transaction(async (m) => {
      const orden = await m.getRepository(Orden).findOne({
        where: { id_orden: id },
        relations: { usuario: true, detalles: { producto: true } },
        lock: { mode: 'pessimistic_write' },
      });
      if (!orden) throw new NotFoundException('Orden no encontrada');

      if (orden.estado !== 'POR_COBRAR')
        throw new BadRequestException('Solo se puede cobrar una orden por cobrar');
      if (orden.id_venta) throw new BadRequestException('La orden ya fue cobrada');
      if (dto.monto_recibido !== undefined && Number(dto.monto_recibido) < Number(orden.total))
        throw new BadRequestException('El monto recibido debe cubrir el total de la orden');

      const precios: Map<number, number> = new Map(
        orden.detalles.map((d) => [d.id_producto, Number(d.precio_unitario)]),
      );
      const items = orden.detalles.map((d) => ({ id_producto: d.id_producto, cantidad: d.cantidad }));
      const venta = await this.ventas.crearConManager(
        m,
        { metodo_pago: dto.metodo_pago, items },
        user,
        precios,
        { id_orden: orden.id_orden, cliente: orden.cliente },
      );

      await m.update(Orden, orden.id_orden, {
        estado: 'COBRADA',
        id_venta: venta.id_venta,
        metodo_pago: dto.metodo_pago,
        fecha_cobro: new Date(),
      });
      orden.estado = 'COBRADA';
      orden.id_venta = venta.id_venta;
      orden.metodo_pago = dto.metodo_pago;
      orden.fecha_cobro = new Date();
      return orden;
    });
  }
}
