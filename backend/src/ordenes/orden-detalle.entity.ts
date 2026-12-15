import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Producto } from '../productos/producto.entity';
import { Orden } from './orden.entity';

@Entity('orden_detalle')
export class OrdenDetalle {
  @PrimaryGeneratedColumn() id_detalle_orden: number;
  @Column() id_orden: number;
  @Column() id_producto: number;
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) precio_unitario: number;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) subtotal: number;

  @ManyToOne(() => Orden, (o) => o.detalles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_orden' })
  orden: Orden;

  @ManyToOne(() => Producto)
  @JoinColumn({ name: 'id_producto' })
  producto: Producto;
}
