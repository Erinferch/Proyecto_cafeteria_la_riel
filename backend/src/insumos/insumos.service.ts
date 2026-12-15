import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InsumoDto } from './insumos.dto';
import { Insumo } from './insumo.entity';

@Injectable()
export class InsumosService {
  constructor(@InjectRepository(Insumo) private repo: Repository<Insumo>) {}

  // estado: 'bajo' (stock o aviso del equipo) | 'agotado' | 'solicitud' (avisos de compra)
  listar(estado?: string) {
    const qb = this.repo.createQueryBuilder('i').orderBy('i.nom_insumo');
    if (estado === 'agotado') {
      qb.where('i.stock_actual = 0 OR i.estado_manual = :agotado', { agotado: 'AGOTADO' });
    } else if (estado === 'bajo') {
      qb.where('i.stock_actual <= i.stock_minimo OR i.estado_manual IN (:...bajos)', {
        bajos: ['POR_AGOTARSE', 'COMPRADO', 'AGOTADO'],
      });
    } else if (estado === 'solicitud') {
      qb.where('i.estado_manual IN (:...solicitudes)', {
        solicitudes: ['POR_AGOTARSE', 'COMPRADO'],
      });
    }
    return qb.getMany();
  }

  crear(dto: InsumoDto) {
    return this.repo.save(this.repo.create({ ...dto, estado_manual: dto.estado_manual ?? 'AGOTADO' }));
  }

  async actualizar(id: number, dto: InsumoDto) {
    const i = await this.repo.findOneBy({ id_insumo: id });
    if (!i) throw new NotFoundException('Insumo no encontrado');
    return this.repo.save({ ...i, ...dto, estado_manual: dto.estado_manual ?? i.estado_manual ?? 'AGOTADO' });
  }

  // El empleado solo puede marcar POR_AGOTARSE; el administrador gestiona el resto.
  async cambiarEstado(id: number, estado: string, rol: string) {
    if (rol !== 'ADMIN' && estado !== 'POR_AGOTARSE') {
      throw new ForbiddenException('Solo el administrador puede cambiar este estado');
    }

    const i = await this.repo.findOneBy({ id_insumo: id });
    if (!i) throw new NotFoundException('Insumo no encontrado');
    return this.repo.save({ ...i, estado_manual: estado });
  }
}
