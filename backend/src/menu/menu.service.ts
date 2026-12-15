import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Menu } from './menu.entity';

@Injectable()
export class MenuService {
  constructor(@InjectRepository(Menu) private repo: Repository<Menu>) {}

  private async primero() {
    const [m] = await this.repo.find({ order: { id_menu: 'ASC' }, take: 1 });
    if (!m) throw new NotFoundException('Menú no configurado (ejecuta npm run seed)');
    return m;
  }

  // Menú público: categorías con sus productos disponibles
  async obtener() {
    const m = await this.primero();
    const menu = await this.repo.createQueryBuilder('m')
      .leftJoinAndSelect('m.categorias', 'c')
      .leftJoinAndSelect('c.productos', 'p', 'p.disponible = true')
      .where('m.id_menu = :id', { id: m.id_menu })
       .orderBy('c.id_categoria', 'ASC').addOrderBy('p.nom_producto', 'ASC').getOne();
    return menu;
  }

  async generarCartaPdf(): Promise<Buffer> {
    const m = await this.primero();
    const menu = await this.repo.createQueryBuilder('m')
      .leftJoinAndSelect('m.categorias', 'c')
      .leftJoinAndSelect('c.productos', 'p', 'p.disponible = true')
      .where('m.id_menu = :id', { id: m.id_menu })
      .orderBy('c.id_categoria', 'ASC')
      .addOrderBy('p.nom_producto', 'ASC')
      .getOne();

    if (!menu) throw new NotFoundException('Menú no configurado');

    // PDFKit is already used by the reports module; keep this generation
    // server-side so every request reads current PostgreSQL prices.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));

    const buffer = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const pageWidth = 595.28 - 96;
    const brown = '#4B2E1F';
    const muted = '#806D5D';
    const caramel = '#B97945';
    const line = '#E5D7C8';
    const ensureSpace = (height: number) => {
      if (doc.y + height > 795) doc.addPage();
    };

    doc.fillColor(brown).font('Helvetica-Bold').fontSize(23).text('El Café de la Riel', 48, doc.y, { width: pageWidth, align: 'center' });
    doc.moveDown(0.25);
    doc.fillColor(muted).font('Helvetica').fontSize(11).text(menu.descripcion || 'Carta de la cafetería', 48, doc.y, { width: pageWidth, align: 'center' });
    doc.moveDown(0.35);
    doc.fillColor(muted).fontSize(8.5).text(
      `Precios vigentes · Actualizado ${new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`,
      48,
      doc.y,
      { width: pageWidth, align: 'center' },
    );
    doc.moveDown(0.8);
    doc.moveTo(48, doc.y).lineTo(48 + pageWidth, doc.y).strokeColor(caramel).lineWidth(1.2).stroke();
    doc.moveDown(0.8);

    for (const categoria of menu.categorias ?? []) {
      const productos = (categoria.productos ?? []).filter((p) => p.disponible);
      if (!productos.length) continue;

      ensureSpace(68);
      const categoryY = doc.y;
      const categoryTextWidth = pageWidth - 76;
      doc.font('Helvetica-Bold').fontSize(13);
      const categoryHeight = Math.max(25, doc.heightOfString(categoria.nom_categoria, { width: categoryTextWidth }) + 12);
      // A full-width accent keeps long category names aligned and avoids
      // inheriting the x-position used by the previous right-aligned price.
      doc.roundedRect(48, categoryY, pageWidth, categoryHeight, 5).fill('#F5E9DC');
      doc.rect(48, categoryY, 4, categoryHeight).fill(caramel);
      doc.fillColor(brown).font('Helvetica-Bold').fontSize(13).text(categoria.nom_categoria, 62, categoryY + 6, {
        width: categoryTextWidth,
      });
      doc.y = categoryY + categoryHeight + 5;
      if (categoria.descripcion) {
        doc.fillColor(muted).font('Helvetica-Oblique').fontSize(9.2).text(categoria.descripcion, 48, doc.y, {
          width: pageWidth,
          lineGap: 1,
        });
        doc.moveDown(0.25);
      }
      doc.moveDown(0.3);

      for (const producto of productos) {
        const descripcion = producto.descripcion?.trim();
        const rowHeight = descripcion ? 43 : 28;
        ensureSpace(rowHeight + 12);
        const y = doc.y;
        const price = `Bs ${Number(producto.precio_producto || 0).toFixed(2)}`;
        doc.fillColor(brown).font('Helvetica-Bold').fontSize(10.5).text(producto.nom_producto, 48, y, {
          width: pageWidth - 90,
          continued: false,
        });
        doc.fillColor(brown).font('Helvetica-Bold').fontSize(10.5).text(price, 48 + pageWidth - 82, y, {
          width: 82,
          align: 'right',
        });
        if (descripcion) {
          doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(descripcion, 48, y + 15, {
            width: pageWidth - 90,
            lineGap: 1,
          });
        }
        doc.moveTo(48, y + rowHeight - 5).lineTo(48 + pageWidth, y + rowHeight - 5)
          .strokeColor(line).lineWidth(0.5).stroke();
        doc.y = y + rowHeight + 2;
        doc.x = 48;
      }
      doc.moveDown(0.45);
    }

    doc.flushPages();
    doc.end();
    return buffer;
  }

  async actualizar(descripcion: string) {
    const m = await this.primero();
    await this.repo.update(m.id_menu, { descripcion });
    return this.primero();
  }

  async guardarPdf(ruta: string) {
    const m = await this.primero();
    await this.repo.update(m.id_menu, { menu_pdf: ruta });
    return this.primero();
  }
}
