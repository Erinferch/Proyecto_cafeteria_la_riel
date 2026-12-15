import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { Categoria } from './categorias/categoria.entity';
import { Menu } from './menu/menu.entity';
import { Rol } from './usuarios/rol.entity';
import { Usuario } from './usuarios/usuario.entity';

// Datos iniciales: roles, menú, categorías y usuario administrador
async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const ds = app.get(DataSource);

  for (const [nom_rol, descripcion] of [['ADMIN', 'Administrador del sistema'], ['EMPLEADO', 'Personal de la cafetería']])
    if (!(await ds.getRepository(Rol).findOneBy({ nom_rol }))) await ds.getRepository(Rol).save({ nom_rol, descripcion });

  let menu = (await ds.getRepository(Menu).find({ take: 1 }))[0];
  if (!menu) menu = await ds.getRepository(Menu).save({ descripcion: 'Menú El Café de la Riel' });

  for (const [nom_categoria, descripcion] of [['Bebidas calientes', 'Cafés e infusiones'], ['Frappés', 'Bebidas frías batidas'], ['Comidas', 'Sándwiches y snacks']])
    if (!(await ds.getRepository(Categoria).findOneBy({ nom_categoria }))) await ds.getRepository(Categoria).save({ nom_categoria, descripcion, id_menu: menu.id_menu });

  const correo = process.env.ADMIN_EMAIL ?? 'admin@cafedelariel.com';
  if (!(await ds.getRepository(Usuario).findOneBy({ correo }))) {
    const rol = await ds.getRepository(Rol).findOneByOrFail({ nom_rol: 'ADMIN' });
    await ds.getRepository(Usuario).save({
      nombre: 'Admin', apellido: 'Sistema', correo, id_rol: rol.id_rol,
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD ?? 'Admin12345', 10),
    });
  }
  console.log(`Datos iniciales listos. Admin: ${correo}`);
  await app.close();
}
seed().catch((e) => { console.error(e); process.exit(1); });
