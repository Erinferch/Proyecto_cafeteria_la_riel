import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Menu } from '../menu/menu.entity';
import { Producto } from '../productos/producto.entity';

@Entity('categoria')
export class Categoria {
  @PrimaryGeneratedColumn() id_categoria: number;
  @Column({ length: 60, unique: true }) nom_categoria: string;
  @Column({ type: 'varchar', length: 200, nullable: true }) descripcion: string | null;
  @Column() id_menu: number;
  @ManyToOne(() => Menu, (m) => m.categorias)
  @JoinColumn({ name: 'id_menu' })
  menu: Menu;
  @OneToMany(() => Producto, (p) => p.categoria) productos: Producto[];
}
