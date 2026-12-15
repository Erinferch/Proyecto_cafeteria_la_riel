import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Receta } from '../productos/receta.entity';

@Entity('insumo')
export class Insumo {
  @PrimaryGeneratedColumn() id_insumo: number;
  @Column({ length: 100, unique: true }) nom_insumo: string;
  @Column({ type: 'varchar', length: 200, nullable: true }) descripcion: string | null;
  @Column({ length: 20 }) unidad_medida: string;
  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 }) stock_actual: number;
  @Column({ type: 'numeric', precision: 10, scale: 2, default: 0 }) stock_minimo: number;
  @Column({ default: true }) activo: boolean;

  @Column({ length: 20, default: 'AGOTADO' }) estado_manual: string;

  @OneToMany(() => Receta, (r) => r.insumo) recetas: Receta[];
}
