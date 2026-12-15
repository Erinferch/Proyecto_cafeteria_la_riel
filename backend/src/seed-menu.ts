import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { Categoria } from './categorias/categoria.entity';
import { Menu } from './menu/menu.entity';
import { Producto } from './productos/producto.entity';
import { CATEGORIAS } from './menu-data';

// Carga (o actualiza) las categorías y productos del menú. Se puede ejecutar varias veces sin duplicar.
async function seedMenu() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const ds = app.get(DataSource);
  const cats = ds.getRepository(Categoria);
  const prods = ds.getRepository(Producto);

  let menu = (await ds.getRepository(Menu).find({ take: 1 }))[0];
  if (!menu) menu = await ds.getRepository(Menu).save({ descripcion: 'Menú El Café de la Riel' });

  // Quita las categorías de ejemplo del primer seed, solo si están vacías
  for (const viejo of ['Bebidas calientes', 'Frappés', 'Comidas']) {
    const c = await cats.findOneBy({ nom_categoria: viejo });
    if (c && (await prods.countBy({ id_categoria: c.id_categoria })) === 0) await cats.delete(c.id_categoria);
  }

  let nuevos = 0, existentes = 0;
  for (const c of CATEGORIAS) {
    let cat = await cats.findOneBy({ nom_categoria: c.nombre });
    if (cat) await cats.update(cat.id_categoria, { descripcion: c.descripcion });
    else cat = await cats.save(cats.create({ nom_categoria: c.nombre, descripcion: c.descripcion, id_menu: menu.id_menu }));

    for (const pr of c.productos) {
      const ya = await prods.findOneBy({ nom_producto: pr.nombre, id_categoria: cat.id_categoria });
      if (ya) {
        existentes++;
        // Si ya pusiste precio en el archivo, lo actualiza y deja el producto disponible
        if (pr.precio > 0) await prods.update(ya.id_producto, { precio_producto: pr.precio, disponible: true });
      } else {
        nuevos++;
        await prods.save(prods.create({
          nom_producto: pr.nombre, descripcion: pr.descripcion ?? null, precio_producto: pr.precio,
          disponible: pr.precio > 0, id_categoria: cat.id_categoria,
        }));
      }
    }
  }
  console.log(`Menú cargado: ${CATEGORIAS.length} categorías, ${nuevos} productos nuevos, ${existentes} ya existían.`);
  await app.close();
}
seedMenu().catch((e) => { console.error(e); process.exit(1); });
