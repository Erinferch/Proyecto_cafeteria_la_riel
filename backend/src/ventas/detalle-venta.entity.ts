import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Producto } from '../productos/producto.entity';
import { Venta } from './venta.entity';

@Entity('detalle_venta')
export class DetalleVenta {
  @PrimaryGeneratedColumn() id_detalle: number;
  @Column() id_venta: number;
  @Column() id_producto: number;
  @Column({ type: 'int' }) cantidad: number;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) precio_unitario: number;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) subtotal: number;
  @ManyToOne(() => Venta, (v) => v.detalles, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_venta' })
  venta: Venta;
  @ManyToOne(() => Producto)
  @JoinColumn({ name: 'id_producto' })
  producto: Producto;
}
