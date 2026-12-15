import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuarios.dto';
import { Usuario } from './usuario.entity';

const toRol = (id_rol: number): 'ADMIN' | 'EMPLEADO' => (Number(id_rol) === 1 ? 'ADMIN' : 'EMPLEADO');

@Injectable()
export class UsuariosService {
  constructor(@InjectRepository(Usuario) private repo: Repository<Usuario>) {}

  listarRoles() { return [{ id_rol: 1, nom_rol: 'ADMIN' }, { id_rol: 2, nom_rol: 'EMPLEADO' }]; }
  listar() { return this.repo.find({ order: { id_usuario: 'ASC' } }); }

  async obtener(id: number) {
    const u = await this.repo.findOneBy({ id_usuario: id });
    if (!u) throw new NotFoundException('Usuario no encontrado');
    return u;
  }

  async crear(dto: CrearUsuarioDto) {
    const correo = dto.correo.trim().toLowerCase();
    const password_hash = await bcrypt.hash(dto.password, 10);
    const entity = this.repo.create({
      nombre: dto.nombre,
      apellido: dto.apellido,
      correo,
      password_hash,
      rol: toRol((dto as any).id_rol),
      estado: dto.activo ?? true,
    });
    const u = await this.repo.save(entity);
    return this.obtener(u.id_usuario);
  }

  async actualizar(id: number, dto: ActualizarUsuarioDto, quienId: number) {
    await this.obtener(id);
    if (id === quienId && dto.activo === false) throw new BadRequestException('No puedes desactivarte a ti mismo');
    const { password, id_rol, activo, ...resto } = dto as any;
    const patch: any = { ...resto };
    if (patch.correo) patch.correo = String(patch.correo).trim().toLowerCase();
    if (password) patch.password_hash = await bcrypt.hash(password, 10);
    if (typeof activo === 'boolean') patch.estado = activo;
    if (id_rol !== undefined) patch.rol = toRol(id_rol);
    await this.repo.update(id, patch);
    return this.obtener(id);
  }

  async cambiarEstado(id: number, activo: boolean, quienId: number) {
    if (id === quienId && !activo) throw new BadRequestException('No puedes desactivarte a ti mismo');
    await this.obtener(id);
    await this.repo.update(id, { estado: activo } as any);
    return { message: activo ? 'Usuario activado' : 'Usuario desactivado' };
  }
}
