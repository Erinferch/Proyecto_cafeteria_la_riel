import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Categoria } from '../categorias/categoria.entity';
import { Receta } from './receta.entity';

@Entity('producto')
export class Producto {
  @PrimaryGeneratedColumn() id_producto: number;
  @Column({ length: 100 }) nom_producto: string;
  @Column({ type: 'varchar', length: 300, nullable: true }) descripcion: string | null;
  @Column({ type: 'numeric', precision: 10, scale: 2 }) precio_producto: number;
  @Column({ type: 'varchar', length: 255, nullable: true }) imagen: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) imagen_public_id: string | null;
  @Column({ default: true }) disponible: boolean;
  @Column() id_categoria: number;
  @ManyToOne(() => Categoria, (c) => c.productos)
  @JoinColumn({ name: 'id_categoria' })
  categoria: Categoria;
  @OneToMany(() => Receta, (r) => r.producto) recetas: Receta[];
}
