import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Producto } from './producto.entity';
import { Receta } from './receta.entity';
import { ProductoDto, RecetaDto } from './productos.dto';

@Injectable()
export class ProductosService {
  constructor(
    @InjectRepository(Producto) private repo: Repository<Producto>,
    @InjectRepository(Receta) private recetas: Repository<Receta>,
    private ds: DataSource,
  ) {}

  private validarImagen(imagen?: string | null) {
    if (imagen === undefined || imagen === null || imagen === '') return;
    let url: URL;
    try { url = new URL(imagen); } catch { throw new BadRequestException('La imagen debe ser una URL válida de Cloudinary'); }
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') {
      throw new BadRequestException('La imagen debe pertenecer a Cloudinary');
    }
  }

  async listar(f: { categoria?: string; disponible?: string; q?: string }) {
    const qb = this.repo.createQueryBuilder('p').leftJoinAndSelect('p.categoria', 'c').orderBy('p.nom_producto');
    if (f.categoria) qb.andWhere('p.id_categoria = :cat', { cat: Number(f.categoria) });
    if (f.disponible) qb.andWhere('p.disponible = :d', { d: f.disponible === 'true' });
    if (f.q) qb.andWhere('p.nom_producto ILIKE :q', { q: `%${f.q}%` });
    const productos = await qb.getMany();
    return Promise.all(productos.map((p) => this.evaluarDisponibilidad(p)));
  }

  // Indica si el producto puede pedirse: precio > 0 y stock de insumos suficiente para 1 unidad.
  private async evaluarDisponibilidad(p: Producto): Promise<Producto & { puedePedido: boolean }> {
    if (Number(p.precio_producto) <= 0) return { ...p, puedePedido: false };
    const recetas = await this.recetas.find({ where: { id_producto: p.id_producto } });
    for (const r of recetas) {
      if (Number(r.insumo.stock_actual) < Number(r.cantidad)) return { ...p, puedePedido: false };
    }
    return { ...p, puedePedido: true };
  }

  async obtener(id: number) {
    const p = await this.repo.findOne({ where: { id_producto: id }, relations: { categoria: true } });
    if (!p) throw new NotFoundException('Producto no encontrado');
    return p;
  }

  async crear(dto: ProductoDto) {
    this.validarImagen(dto.imagen);
    const p = await this.repo.save(this.repo.create(dto));
    return this.obtener(p.id_producto);
  }

  async actualizar(id: number, dto: ProductoDto) {
    await this.obtener(id);
    this.validarImagen(dto.imagen);
    // La imagen solo cambia si se envía una nueva (se sube aparte con POST /:id/imagen)
    const { imagen, descripcion, ...resto } = dto;
    await this.repo.update(id, { ...resto, descripcion: descripcion ?? null, ...(imagen !== undefined ? { imagen } : {}) });
    return this.obtener(id);
  }

  async disponible(id: number, disponible: boolean) {
    await this.obtener(id);
    await this.repo.update(id, { disponible });
    return this.obtener(id);
  }

  async imagen(id: number, ruta: string) {
    await this.obtener(id);
    await this.repo.update(id, { imagen: ruta });
    return this.obtener(id);
  }

  async eliminar(id: number) {
    await this.obtener(id);
    await this.repo.delete(id);
    return { message: 'Producto eliminado' };
  }

  async verReceta(id: number) {
    const r = await this.recetas.find({ where: { id_producto: id } });
    return r.map((x) => ({ id_receta: x.id_receta, id_insumo: x.id_insumo, nom_insumo: x.insumo.nom_insumo, unidad_medida: x.insumo.unidad_medida, cantidad: x.cantidad }));
  }

  // Reemplaza la receta completa en una transacción
  async guardarReceta(id: number, dto: RecetaDto) {
    await this.obtener(id);
    await this.ds.transaction(async (m) => {
      await m.delete(Receta, { id_producto: id });
      for (const it of dto.items) await m.save(Receta, m.create(Receta, { id_producto: id, id_insumo: it.id_insumo, cantidad: it.cantidad }));
    });
    return { message: 'Receta actualizada' };
  }
}
