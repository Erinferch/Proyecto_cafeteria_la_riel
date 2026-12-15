# Backend NestJS – Sistema Web de Gestión "El Café de la Riel"
NestJS + TypeScript + TypeORM + PostgreSQL (JWT, bcrypt, class-validator). Frontend: React.

## Puesta en marcha
1. Crear en PostgreSQL la base `cafe_riel` (pgAdmin o `CREATE DATABASE cafe_riel;`)
2. Copiar `.env.example` a `.env` y completar `DATABASE_URL` (tu contraseña) y `JWT_SECRET`
3. `npm install`
4. `npm run start:dev`  (la primera vez TypeORM crea las tablas solo) y esperar "API escuchando"
5. En otra terminal: `npm run seed`  (roles, menú, categorías y usuario admin)
6. Opcional: `npm run seed:menu`  (carga/actualiza las categorías y productos reales del menú desde `src/menu-data.ts`)

API en http://localhost:4000/api

> **Imágenes de productos:** se suben a Cloudinary. Completa `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` en `.env`. Si no los configuras, el resto del sistema funciona igual (el catálogo usa imágenes de respaldo). El PDF del menú se guarda localmente en `uploads/`.

## Estructura (un módulo Nest por carpeta: module, controller, service, dto, entity)
src/auth · usuarios (+roles) · productos (+receta) · categorias · insumos · ventas · ordenes · reportes · menu · common (guards, decorators, filtros)

## Seguridad
- `JwtAuthGuard` global: todas las rutas exigen token, salvo las marcadas `@Public()` (login y GET /menu)
- `RolesGuard` global + `@Roles('ADMIN')` en cada ruta restringida

## Endpoints (prefijo /api)
| Módulo | Ruta | Acceso |
|---|---|---|
| Auth | POST /auth/login (público), GET /auth/me, PUT /auth/password | todos |
| Usuarios/roles | GET/POST /usuarios, GET/PUT /usuarios/:id, PATCH /usuarios/:id/estado, GET /usuarios/roles | ADMIN |
| Productos | GET /productos?categoria=&disponible=&q=, GET /:id, GET /:id/receta | todos |
| | POST, PUT /:id, DELETE /:id, POST /:id/imagen (campo `imagen`), PUT /:id/receta `{items:[{id_insumo,cantidad}]}`, PATCH /:id/disponible | ADMIN |
| Categorías | GET (todos); POST, PUT, DELETE | ADMIN |
| Insumos | GET /insumos?estado=bajo\|agotado\|solicitud (todos); POST, PUT | ADMIN |
| | PATCH /insumos/:id/estado `{estado:"POR_AGOTARSE"\|"COMPRADO"\|"DISPONIBLE"\|"AGOTADO"\|"AUTO"}` | EMPLEADO solo POR_AGOTARSE; el resto ADMIN |
| Ventas | POST /ventas `{metodo_pago:"EFECTIVO"\|"QR", items:[{id_producto,cantidad}]}`, GET /ventas?fecha=, GET /ventas/:id | todos (empleado ve solo las suyas) |
| | PATCH /ventas/:id/anular | ADMIN |
| Órdenes | GET /ordenes?estado=&fecha=, GET /ordenes/:id, POST /ordenes `{cliente?,nota?,items:[{id_producto,cantidad}]}` | todos |
| | PATCH /ordenes/:id/estado `{estado:"PENDIENTE"\|"EN_PREPARACION"\|"LISTO"\|"CANCELADA"}`, POST /ordenes/:id/cobrar `{metodo_pago}` | ADMIN, EMPLEADO (cancelar: ADMIN o dueño si está PENDIENTE) |
| Reportes | GET/POST /reportes/insumos | todos |
| | PATCH /reportes/insumos/:id/estado, GET ventas-diarias, ventas-rango?desde=&hasta=, productos-mas-vendidos, insumos-criticos | ADMIN |
| Menú | GET /menu (público); PUT /menu, POST /menu/pdf (campo `menu_pdf`) | ADMIN |

El precio y el total de la venta los calcula el servidor y se descuentan los insumos según la receta (transacción).

El campo `estado_manual` del insumo puede ser `AUTO` (calculado desde el stock), `POR_AGOTARSE` (aviso del empleado), `COMPRADO` (admin registró la compra), `DISPONIBLE` o `AGOTADO` (estado final elegido por el admin).
