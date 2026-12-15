import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Usuario } from './usuario.entity';

@Entity('rol')
export class Rol {
  @PrimaryGeneratedColumn() id_rol: number;
  @Column({ length: 30, unique: true }) nom_rol: string;
  @Column({ type: 'varchar', length: 200, nullable: true }) descripcion: string | null;
  @OneToMany(() => Usuario, (u) => u.rol) usuarios: Usuario[];
}
