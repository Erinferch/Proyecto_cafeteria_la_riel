import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { CrearReporteDto, EstadoReporteDto, RangoDto } from './reportes.dto';
import { ReportesService } from './reportes.service';

@Controller('reportes')
export class ReportesController {
  constructor(private s: ReportesService) {}

  // Observaciones de insumos (cualquier usuario las registra; el admin las gestiona)
  @Get('insumos') observaciones(@CurrentUser() u: AuthUser, @Query('estado') estado?: string) { return this.s.listarObservaciones(u, estado); }
  @Post('insumos') crear(@Body() dto: CrearReporteDto, @CurrentUser() u: AuthUser) { return this.s.crearObservacion(dto, u); }
  @Roles('ADMIN') @Patch('insumos/:id/estado')
  estado(@Param('id', ParseIntPipe) id: number, @Body() dto: EstadoReporteDto) { return this.s.cambiarEstado(id, dto.estado); }

  // Estadísticas (solo ADMIN)
  @Roles('ADMIN') @Get('ventas-diarias') diarias(@Query('fecha') fecha?: string) { return this.s.ventasDiarias(fecha); }
  @Roles('ADMIN') @Get('ventas-rango') rango(@Query() q: RangoDto) { return this.s.ventasRango(q.desde, q.hasta); }
  @Roles('ADMIN') @Get('productos-mas-vendidos')
  top(@Query('limite') limite?: string) { return this.s.productosMasVendidos(Math.min(Math.max(Number(limite) || 10, 1), 50)); }
  @Roles('ADMIN') @Get('insumos-criticos') criticos() { return this.s.insumosCriticos(); }

  @Roles('ADMIN')
  @Get('ventas-diarias/pdf')
  async diarioPdf(@Query('fecha') fecha: string, @Res() res: Response) {
    const buffer = await this.s.ventasDiariasPdf(fecha);
    const name = `reporte-ventas-${fecha || 'hoy'}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    res.end(buffer);
  }
}
