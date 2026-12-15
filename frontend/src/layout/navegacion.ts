// Opciones del menú lateral. Si "roles" no está, la ven todos los usuarios.
export interface ItemNav {
  ruta: string;
  etiqueta: string;
  icono: string;
  roles?: string[];
}

export const NAVEGACION: ItemNav[] = [
  { ruta: '/dashboard', etiqueta: 'Inicio', icono: 'home' },
  { ruta: '/ventas', etiqueta: 'Ventas', icono: 'cart' },
  { ruta: '/ordenes', etiqueta: 'Órdenes', icono: 'receipt' },
  { ruta: '/productos', etiqueta: 'Productos', icono: 'box' },
  { ruta: '/categorias', etiqueta: 'Categorías', icono: 'tag', roles: ['ADMIN'] },
  { ruta: '/insumos', etiqueta: 'Insumos', icono: 'flask' },
  { ruta: '/reportes', etiqueta: 'Reportes', icono: 'chart' },
  { ruta: '/usuarios', etiqueta: 'Usuarios', icono: 'users', roles: ['ADMIN'] },
  { ruta: '/menu', etiqueta: 'Menú', icono: 'book', roles: ['ADMIN'] },
];
