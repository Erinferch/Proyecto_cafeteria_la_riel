import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity';
import { DetalleVenta } from './detalle-venta.entity';

@Entity('venta')
export class Venta {
  @PrimaryGeneratedColumn() id_venta: number;
  @Column({ type: 'date', default: () => 'CURRENT_DATE' }) fecha: string;
  @Column({ type: 'time', default: () => 'CURRENT_TIME' }) hora: string;
  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 }) total: number;
  @Column({ length: 20 }) metodo_pago: string; // EFECTIVO | QR
  @Column({ length: 20, default: 'COMPLETADA' }) estado: string; // COMPLETADA | ANULADA
  @Column() id_usuario: number;
  // Orden de origen (cuando la venta se crea al cobrar una orden)
  @Column({ type: 'int', nullable: true }) id_orden: number | null;
  // Cliente o mesa de la orden de origen
  @Column({ type: 'varchar', length: 80, nullable: true }) cliente: string | null;
  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;
  @OneToMany(() => DetalleVenta, (d) => d.venta) detalles: DetalleVenta[];
}
