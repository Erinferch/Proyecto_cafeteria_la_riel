// Categorías y productos del menú de "El Café de la Riel".
// Los precios están en 0: completa cada precio (en Bs) y vuelve a ejecutar: npx ts-node src/seed-menu.ts
// Mientras el precio sea 0, el producto queda NO disponible para que no se venda por error.

export interface ProductoSeed { nombre: string; descripcion?: string; precio: number }
export interface CategoriaSeed { nombre: string; descripcion: string; productos: ProductoSeed[] }

const p = (nombre: string, descripcion?: string, precio = 0): ProductoSeed => ({ nombre, descripcion, precio });

export const CATEGORIAS: CategoriaSeed[] = [
  {
    nombre: 'Café de Especialidad',
    descripcion: 'Selección de cafés preparados con granos seleccionados y técnicas artesanales, incluyendo espressos, lattes, capuchinos y combinaciones especiales como el affogato.',
    productos: [
      p('Capuchino'),
      p('Capuchino helado'),
      p('Americano helado'),
      p('Expreso'),
      p('Affogato de café', 'Café + 1 porción de helado'),
      p('Café destilado'),
      p('Café eco'),
      p('Café con leche'),
    ],
  },
  {
    nombre: 'Infusiones y Tés',
    descripcion: 'Bebidas calientes aromáticas elaboradas con hierbas naturales, hojas frescas de menta y mezclas herbales relajantes.',
    productos: [
      p('Té'), p('Té verde'), p('Chocolate'), p('Sultana'),
      p('Infusión de durazno'), p('Infusión de piña'), p('Infusión de manzana'), p('Infusión de trimate'),
      p('Infusión de manzanilla'), p('Infusión de anís'), p('Infusión de cedrón'), p('Infusión de boldo'),
      p('Infusión de naranja'), p('Infusión de toronja'), p('Infusión de flor de jamaica'), p('Infusión de yerba luisa'), p('Infusión de coca'),
      p('Chocolate con leche'), p('Manzanilla con leche'), p('Té con leche'), p('Solo leche'),
    ],
  },
  {
    nombre: 'Sándwiches y Salados',
    descripcion: 'Opciones recién preparadas en pan tostado o artesanal con rellenos clásicos como jamón, queso derretido, huevo y vegetales frescos.',
    productos: [
      p('Sándwich de jamón y queso', 'Jamón, queso muzarella, pan molde'),
      p('Sándwich de pollo', 'Pollo + tomate, mayonesa, mostaza'),
      p('Sándwich de carne molida', 'Carne molida + tomate, mayonesa, mostaza'),
      p('Sándwich de palta', 'Palta + tomate'),
      p('Sándwich de huevo', 'Huevo + tomate, mayonesa, mostaza'),
      p('Sándwich de carne fría', 'Carne fría + tomate, mayonesa, mostaza'),
      p('Pan tostado con mantequilla', '2 unidades de pan tostado y mantequilla'),
      p('Pan tostado con mermelada', '2 unidades de pan tostado y mermelada'),
      p('Pan tostado con dulce de leche', '2 unidades de pan tostado y dulce de leche'),
      p('Pan con mantequilla'), p('Pan con mermelada'), p('Pan con dulce de leche'),
    ],
  },
  {
    nombre: 'Queques y Repostería',
    descripcion: 'Variedad de queques caseros, panqueques y postres dulces ideales para acompañar cualquier bebida caliente o fría.',
    productos: [
      p('Queque con porción de helado'),
      p('Queque de naranja'), p('Queque de limón'), p('Queque de chocolate'), p('Queque de choclo'), p('Queque de coco'), p('Queque de plátano'),
      p('Panqueques con dulce de leche', '2 unidades de panqueque + dulce de leche + leche condensada o miel de maple'),
      p('Panqueques con plátanos y gelatina', '2 unidades de panqueque + plátanitos + gelatina + dulce de leche + leche condensada o miel de maple'),
      p('Panqueques con plátanos, gelatina y helado', '2 unidades de panqueque + plátanitos + gelatina + 1 porción de helado + dulce de leche + leche condensada o miel de maple'),
    ],
  },
  {
    nombre: 'Frappés y Malteadas',
    descripcion: 'Bebidas frías y cremosas batidas con hielo, frutas o chocolate, coronadas con crema batida y toppings dulces.',
    productos: [
      p('Frappé de Oreo', 'Café + chocolate + leche + hielo + galleta + grajeas y cirope'),
      p('Frappé de moca café', 'Chocolate + leche + hielo + azúcar + galletas + grajeas y cirope'),
      p('Frappé de frutilla', 'Leche + hielo + galletas + grajeas y cirope'),
      p('Frappé de mango', 'Leche + hielo + galletas + grajeas y cirope'),
      p('Frappé de maracuyá', 'Leche + hielo + galletas + grajeas y cirope'),
      p('Frappé de limón', 'Leche + hielo + galletas + grajeas'),
      p('Milk shake de Oreo', 'Helado de chocolate + leche + hielo + azúcar + galleta + grajeas y cirope'),
      p('Milk shake de mocachocolate', 'Helado de dulce de leche + leche + hielo + azúcar + galleta + grajeas y cirope'),
      p('Milk shake de fresa', 'Helado de frutilla + leche + hielo + azúcar + galleta + grajeas y cirope'),
      p('Milk shake de banana-chocolate', 'Café + helado de vainilla + leche + galletas + grajeas y cirope'),
    ],
  },
  {
    nombre: 'Jugos Naturales y Smoothies',
    descripcion: 'Bebidas refrescantes y saludables elaboradas al momento con frutas frescas de temporada y combinaciones detox.',
    productos: [
      ...['durazno', 'frutilla', 'mango', 'maracuyá', 'arándanos', 'papaya', 'plátano', 'piña'].map((f) => p(`Jugo de ${f} con leche`)),
      ...['limón', 'lima', 'naranja', 'tamarindo', 'manzana verde', 'tumbo', 'carambola', 'limón mandarina', 'sandía'].map((f) => p(`Jugo de ${f} con agua`)),
      p('Energético: pepino, apio, limón y manzana', 'Pepino + apio + limón + manzana + agua'),
      p('Energético: piña, remolacha y cúrcuma', 'Piña + remolacha + cúrcuma + agua'),
      p('Energético: naranja, espinaca y cúrcuma', 'Naranja + espinaca + cúrcuma + agua'),
      p('Energético: papaya, linaza y avena', 'Papaya + linaza + avena + agua'),
      p('Energético: arándanos, plátano y avena', 'Arándanos + plátano + avena + leche'),
      p('Energético: plátano, fresas y wilcaparu', 'Plátano + fresas + wilcaparu + leche'),
      p('Energético: papaya, plátano y kañawa', 'Papaya + plátano + kañawa + leche'),
      p('Energético: manzana, fresas y avena', 'Manzana + fresas + avena + leche'),
    ],
  },
];
