import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Insumo } from '../insumos/insumo.entity';
import { Usuario } from '../usuarios/usuario.entity';

@Entity('reporte')
export class Reporte {
  @PrimaryGeneratedColumn() id_reporte: number;
  @Column() id_insumo: number;
  @Column() id_usuario: number;
  @Column({ type: 'numeric', precision: 10, scale: 2, nullable: true }) cant_observada: number | null;
  @Column({ type: 'varchar', length: 300, nullable: true }) descripcion: string | null;
  @CreateDateColumn({ type: 'timestamp' }) fec_reporte: Date;
  @Column({ length: 20, default: 'PENDIENTE' }) estado: string; // PENDIENTE | REVISADO | ATENDIDO
  @ManyToOne(() => Insumo, { eager: true })
  @JoinColumn({ name: 'id_insumo' })
  insumo: Insumo;
  @ManyToOne(() => Usuario, { eager: true })
  @JoinColumn({ name: 'id_usuario' })
  usuario: Usuario;
}
