import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Insumo } from '../insumos/insumo.entity';
import { Producto } from './producto.entity';

@Entity('receta')
@Unique(['id_producto', 'id_insumo'])
export class Receta {
  @PrimaryGeneratedColumn() id_receta: number;
  @Column() id_producto: number;
  @Column() id_insumo: number;
  @Column({ type: 'numeric', precision: 10, scale: 3 }) cantidad: number;
  @ManyToOne(() => Producto, (p) => p.recetas, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_producto' })
  producto: Producto;
  @ManyToOne(() => Insumo, (i) => i.recetas, { eager: true })
  @JoinColumn({ name: 'id_insumo' })
  insumo: Insumo;
}
