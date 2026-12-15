# El Café de la Riel — Frontend renovado

Este frontend reemplaza la apariencia visual anterior sin cambiar la API del backend.

## Qué incluye
- Diseño moderno de cafetería con tonos espresso, crema y caramelo.
- Login renovado con imagen de portada.
- Dashboard con hero, estadísticas, accesos rápidos e inventario.
- Productos en tarjetas visuales con fotografías grandes.
- Mantiene búsqueda, filtros, disponibilidad, CRUD, subida de imágenes y recetas.
- Diseño responsive para PC, tablet y celular.
- Mantiene React + TypeScript + Vite + Axios + React Router.

## Imágenes
Las imágenes decorativas y las imágenes de respaldo del catálogo usan Unsplash. Las imágenes que ya existen en la base de datos siguen cargándose desde el backend mediante `urlArchivo`.

## Instalación
1. Abre esta carpeta en Visual Studio Code.
2. Ejecuta `npm install`.
3. Revisa `.env` / `.env.example` y deja `VITE_API_URL` apuntando al backend, por ejemplo:
   `http://localhost:4000/api`
4. Ejecuta `npm run dev`.

No se incluye `node_modules` para que npm instale las dependencias correspondientes a tu Windows.
