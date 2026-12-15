# El Café de la Riel — Sistema web de gestión

Sistema completo para administrar una cafetería: ventas, productos, recetas, inventario, reportes, usuarios y menú, con la identidad visual de El Café de la Riel (logo, tipografías y paleta de la carpeta `CAFE DE LA RIEL`).

- **Backend:** NestJS + TypeScript + TypeORM + PostgreSQL + JWT
- **Frontend:** React + TypeScript + Vite + Axios + React Router

## Requisitos
- Node.js 20 o superior
- PostgreSQL 14 o superior
- npm

## Puesta en marcha

### 1. Base de datos
Crea la base en PostgreSQL:

```sql
CREATE DATABASE cafe_riel;
```

### 2. Backend

```powershell
cd backend
npm install
copy .env.example .env
```

Edita `backend\.env` con tu contraseña de PostgreSQL y un `JWT_SECRET` propio.
Opcionalmente agrega las credenciales de Cloudinary para subir imágenes de productos.

```powershell
npm run start:dev     # crea las tablas y levanta la API en http://localhost:4000/api
```

En otra terminal, carga los datos iniciales:

```powershell
npm run seed          # roles, menú y usuario administrador
npm run seed:menu     # categorías y productos reales del menú (opcional)
```

### 3. Frontend

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev           # http://localhost:5173
```

### 4. Ingresa al panel
- Correo: `admin@cafedelariel.com`
- Contraseña: `Admin12345`

Puedes cambiar estos valores en `backend\.env` **antes** de ejecutar `npm run seed`.

## Ejecución con Docker

Docker Compose levanta PostgreSQL, API y frontend con volúmenes persistentes:

```powershell
copy .env.docker.example .env
# Edita .env y define como mínimo JWT_SECRET
docker compose up --build
```

Abre `http://localhost:5173`. La API queda disponible en
`http://localhost:4000/api` y Swagger en `http://localhost:4000/api/docs`.
El contenedor del backend ejecuta los seeds iniciales de forma idempotente
antes de iniciar la API.

## Publicación en internet

El frontend y backend deben publicarse como servicios separados porque
`VITE_API_URL` se incorpora durante el build del frontend.

Variables mínimas del frontend:

```env
VITE_API_URL=https://TU-BACKEND/api
```

Variables mínimas del backend:

```env
NODE_ENV=production
DATABASE_URL=postgresql://...
JWT_SECRET=un-secreto-largo-y-aleatorio
CORS_ORIGIN=https://TU-FRONTEND
FRONTEND_URL=https://TU-FRONTEND
COOKIE_SECURE=true
```

También deben configurarse SMTP para recuperación de contraseña y Cloudinary
si se utilizarán imágenes. Los manifiestos de Kubernetes y sus instrucciones
están en `k8s/README.md`.

Para entregar una URL pública, sube este repositorio a GitHub y conecta el
repositorio con Render, Railway, Fly.io, Vercel u otro proveedor. No coloques
contraseñas reales en GitHub: usa las variables secretas del proveedor.

### Backend en Render

El archivo `render.yaml` crea el backend NestJS y una base PostgreSQL
administrada. En Render selecciona **New → Blueprint**, conecta este
repositorio y elige la rama `main`. Completa las variables marcadas como
`sync: false`:

```env
CORS_ORIGIN=https://frontend-seven-roan-24.vercel.app
FRONTEND_URL=https://frontend-seven-roan-24.vercel.app
SMTP_USER=...
SMTP_PASS=...
SMTP_FROM=...
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

Cuando Render entregue la URL, por ejemplo
`https://cafe-riel-backend.onrender.com`, configura en Vercel:

```env
VITE_API_URL=https://cafe-riel-backend.onrender.com/api
```

Después redeploya el frontend en Vercel.

## Funcionalidades

| Módulo | Descripción |
|---|---|
| Inicio | Resumen de ventas del día, efectivo/QR, insumos críticos y accesos rápidos |
| Ventas | Punto de venta con carrito, método de pago (efectivo/QR), historial, detalle y anulación |
| Órdenes | Cola de pedidos del salón: pendiente → en preparación → listo → cobrado (genera la venta) |
| Productos | Catálogo con imágenes, precios, disponibilidad, categorías y recetas |
| Insumos | Inventario con stock actual/mínimo y alertas de agotamiento |
| Reportes | Ventas por día y por rango, productos más vendidos, insumos críticos y observaciones del equipo |
| Categorías | Alta, edición y eliminación de categorías del menú (ADMIN) |
| Usuarios | Alta, edición, roles y activación/desactivación de cuentas (ADMIN) |
| Menú | Descripción y PDF de la carta para clientes (ADMIN) |
| Mi cuenta | Cambio de contraseña del usuario conectado |

Reglas principales:
- El **ADMIN** ve y administra todo (productos, insumos, categorías, menú, usuarios y reportes).
- El **EMPLEADO** registra ventas y órdenes, consulta el catálogo/inventario, marca insumos como “Por agotarse” y reporta faltantes; no puede crear ni editar productos o insumos. Solo ve sus propias ventas y observaciones.
- El **ADMIN** ve las solicitudes de compra en un panel, marca el insumo como comprado, actualiza el stock y elige el estado final manualmente.
- Las órdenes son compartidas: cualquier usuario avanza la preparación y cobra. El empleado solo puede cancelar sus propias órdenes mientras siguen pendientes; el ADMIN puede cancelar cualquiera.
- Al cobrar una orden se crea la venta y se descuentan los insumos según la receta.
- El precio y el total de cada venta se calculan en el servidor.

## Estructura

```
Cafe_Riel/
├── backend/
│   ├── src/
│   │   ├── auth/          # login JWT, perfil y cambio de contraseña
│   │   ├── usuarios/      # usuarios y roles
│   │   ├── productos/     # productos y recetas
│   │   ├── categorias/
│   │   ├── insumos/
│   │   ├── ventas/        # ventas y detalles
│   │   ├── ordenes/       # cola de pedidos del salón
│   │   ├── reportes/      # estadísticas y observaciones
│   │   ├── menu/          # menú y PDF
│   │   ├── common/        # guards, decoradores, filtros, uploads
│   │   └── seed*.ts       # datos iniciales
│   └── uploads/           # PDFs del menú
└── frontend/
    └── src/
        ├── api/           # axios + token
        ├── auth/          # sesión y rutas protegidas
        ├── layout/        # panel lateral y barra superior
        ├── pages/         # una página por módulo
        ├── components/
        ├── utils/
        └── styles/
```

## Scripts útiles

| Carpeta | Comando | Qué hace |
|---|---|---|
| backend | `npm run start:dev` | API en modo desarrollo |
| backend | `npm run build` | Compila a `dist/` |
| backend | `npm run seed` | Roles, menú y admin |
| backend | `npm run seed:menu` | Categorías y productos del menú |
| frontend | `npm run dev` | Servidor de desarrollo |
| frontend | `npm run build` | Build de producción |

## Problemas comunes

- **No conecta con la base:** revisa que PostgreSQL esté encendido y que `DATABASE_URL` tenga el usuario, contraseña y base correctos.
- **No aparecen mis productos:** revisa que estén marcados como disponibles y que el precio sea mayor a 0.
- **No sube imágenes:** configura las variables de Cloudinary en `backend\.env`.
- **Error de CORS:** `CORS_ORIGIN` del backend debe coincidir con la URL del frontend (`http://localhost:5173`).
- **Token vencido:** cierra sesión y vuelve a entrar.
