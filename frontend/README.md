# Frontend – El Café de la Riel (React + TypeScript + Vite)

Interfaz del sistema de gestión de la cafetería. Consume la API del backend (`/api`).

## Puesta en marcha
1. `npm install`
2. `copy .env.example .env` (Windows) — apunta a la API: `VITE_API_URL=http://localhost:4000/api`
3. `npm run dev` → http://localhost:5173 (el backend debe estar encendido)

## Módulos
| Ruta | Módulo | Acceso |
|---|---|---|
| `/dashboard` | Inicio: resumen del día, insumos críticos y accesos rápidos | Todos |
| `/ventas` | Punto de venta, carrito, método de pago e historial | Todos |
| `/ordenes` | Cola de pedidos: preparación, entrega y cobro | Todos |
| `/productos` | Catálogo visual, CRUD, imágenes, disponibilidad y recetas | Consulta: todos · Edición: ADMIN |
| `/insumos` | Inventario, aviso de "por agotarse", panel de solicitudes de compra y reportes | Empleado: marcar/reportar · Admin: comprar, editar stock y elegir estado |
| `/reportes` | Estadísticas y observaciones de insumos | Estadísticas: ADMIN · Observaciones: todos |
| `/categorias` | Categorías del menú | ADMIN |
| `/usuarios` | Usuarios, roles y activación de cuentas | ADMIN |
| `/menu` | Descripción y PDF del menú para clientes | ADMIN |

El botón **Mi cuenta** del panel lateral permite cambiar la contraseña del usuario conectado. **Cerrar sesión** abre un panel de confirmación antes de salir.

## Estructura
- `src/api` — axios, token, manejo de errores y URLs de archivos.
- `src/auth` — `AuthContext` y `ProtectedRoute`.
- `src/layout` — panel lateral, barra superior, iconos y navegación.
- `src/pages` — una página por módulo.
- `src/components` — modal, animación de carga.
- `src/utils` — formatos de moneda, fechas e imágenes de respaldo.
- `src/styles` — estilos globales.

## Imágenes e identidad
Los recursos de marca viven en `public/brand` y las tipografías en `public/fonts`, extraídos de la carpeta `CAFE DE LA RIEL`: logo (normal y versión clara), collage coloreado, empaque y affogato en WebP, además de Aromatic / Hello Sunday / Incredible. El panel usa esa paleta (azul profundo, caramelo, terracota y crema). Las imágenes subidas desde el catálogo se cargan desde Cloudinary o desde el backend mediante `urlArchivo`.
