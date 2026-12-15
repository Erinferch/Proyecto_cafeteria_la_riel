import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { EstadoInsumoDto, InsumoDto } from './insumos.dto';
import { InsumosService } from './insumos.service';

@Controller('insumos')
export class InsumosController {
  constructor(private s: InsumosService) {}

  @Get() listar(@Query('estado') estado?: string) { return this.s.listar(estado); }

  @Roles('ADMIN') @Post() crear(@Body() dto: InsumoDto) { return this.s.crear(dto); }

  @Roles('ADMIN') @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: InsumoDto) {
    return this.s.actualizar(id, dto);
  }

  // Empleado: "por agotarse". Admin: compra y estado final.
  @Roles('ADMIN', 'EMPLEADO') @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoInsumoDto,
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.cambiarEstado(id, dto.estado, u.rol);
  }
}
