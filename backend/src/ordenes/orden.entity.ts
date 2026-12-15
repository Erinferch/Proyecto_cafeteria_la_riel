import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Usuario } from '../usuarios/usuario.entity';
import { OrdenDetalle } from './orden-detalle.entity';

@Entity('orden')
export class Orden {
  @PrimaryGeneratedColumn() id_orden: number;

  // Nombre del cliente o número de mesa (opcional)
  @Column({ type: 'varchar', length: 80, nullable: true }) cliente: string | null;

  // Indicaciones para cocina (opcional)
  @Column({ type: 'varchar', length: 300, nullable: true }) nota: string | null;

  // Estados del flujo: PENDIENTE | POR_COBRAR | COBRADA | ANULADA
  @Column({ length: 20, default: 'PENDIENTE' }) estado: string;

  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 }) total: number;

  // Venta generada al cobrar la orden
  @Column({ type: 'int', nullable: true }) id_venta: number | null;

  // Método de pago usado al cobrar (EFECTIVO | QR)
  @Column({ type: 'varchar', length: 20, nullable: true }) metodo_pago: string | null;

  // Fecha/hora del cobro
  @Column({ type: 'timestamp', nullable: true }) fecha_cobro: Date | null;

  @Column() id_usuario: number;

  @ManyToOne(() => Usuario)
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;

  @CreateDateColumn({ type: 'timestamp' }) fec_creacion: Date;
  @UpdateDateColumn({ type: 'timestamp' }) fec_actualizacion: Date;

  @OneToMany(() => OrdenDetalle, (d) => d.orden)
  detalles: OrdenDetalle[];
}
