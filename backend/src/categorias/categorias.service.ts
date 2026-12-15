import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Menu } from '../menu/menu.entity';
import { Categoria } from './categoria.entity';
import { CategoriaDto } from './categorias.dto';

@Injectable()
export class CategoriasService {
  constructor(@InjectRepository(Categoria) private repo: Repository<Categoria>, @InjectRepository(Menu) private menus: Repository<Menu>) {}

  listar() { return this.repo.find({ order: { nom_categoria: 'ASC' } }); }

  async obtener(id: number) {
    const c = await this.repo.findOneBy({ id_categoria: id });
    if (!c) throw new NotFoundException('Categoría no encontrada');
    return c;
  }

  private async idMenu(dto: CategoriaDto) {
    if (dto.id_menu) return dto.id_menu;
    const m = await this.menus.find({ order: { id_menu: 'ASC' }, take: 1 });
    if (!m[0]) throw new NotFoundException('Menú no configurado (ejecuta npm run seed)');
    return m[0].id_menu;
  }

  async crear(dto: CategoriaDto) {
    return this.repo.save(this.repo.create({ ...dto, id_menu: await this.idMenu(dto) }));
  }

  async actualizar(id: number, dto: CategoriaDto) {
    await this.obtener(id);
    await this.repo.update(id, { ...dto, id_menu: await this.idMenu(dto) });
    return this.obtener(id);
  }

  async eliminar(id: number) {
    await this.obtener(id);
    await this.repo.delete(id);
    return { message: 'Categoría eliminada' };
  }
}
