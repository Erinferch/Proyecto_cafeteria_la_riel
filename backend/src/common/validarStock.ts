import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Receta } from '../productos/receta.entity';

export async function validarStockParaCantidades(
  m: EntityManager,
  cant: Map<number, number>,
) {
  if (!cant.size) return;
  const ids = [...cant.keys()];
  const recetas = await m.find(Receta, { where: { id_producto: In(ids) } });
  for (const r of recetas) {
    const qty = cant.get(r.id_producto)!;
    const required = Number(r.cantidad) * qty;
    if (Number(r.insumo.stock_actual) < required) {
      throw new BadRequestException(
        `Stock insuficiente para "${r.insumo.nom_insumo}"`,
      );
    }
  }
}
