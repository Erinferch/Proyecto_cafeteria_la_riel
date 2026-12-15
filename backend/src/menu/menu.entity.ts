import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Categoria } from '../categorias/categoria.entity';

@Entity('menu')
export class Menu {
  @PrimaryGeneratedColumn() id_menu: number;
  @Column({ type: 'varchar', length: 200, nullable: true }) descripcion: string | null;
  @Column({ type: 'varchar', length: 255, nullable: true }) menu_pdf: string | null;
  @OneToMany(() => Categoria, (c) => c.menu) categorias: Categoria[];
}
