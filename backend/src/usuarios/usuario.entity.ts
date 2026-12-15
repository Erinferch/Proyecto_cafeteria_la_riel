import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export type Rol = 'ADMIN' | 'EMPLEADO';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn({ name: 'id_usuario' })
  id_usuario: number;

  @Column({ length: 150 })
  nombre: string;

  @Column({ length: 150, default: '' })
  apellido: string;

  // Store normalized (trim + lowercase). Uniqueness is enforced case-insensitively by migration + app logic.
  @Index('UQ_usuarios_correo_lower', { unique: true })
  @Column({ length: 255, unique: true })
  correo: string;

  @Column({ name: 'password_hash', length: 255, nullable: true, type: 'varchar' })
  password_hash: string | null;

  @Column({ type: 'enum', enum: ['ADMIN', 'EMPLEADO'], default: 'EMPLEADO' })
  rol: Rol;

  @Column({ default: true })
  estado: boolean;

  @Column({ name: 'foto_url', type: 'varchar', length: 500, nullable: true })
  foto_url: string | null;

  @Column({ name: 'email_verified', default: false })
  email_verified: boolean;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  last_login_at: Date | null;

  @Column({ name: 'failed_login_attempts', type: 'int', default: 0 })
  failed_login_attempts: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  locked_until: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}
