import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { CobrarOrdenDto, CrearOrdenDto, EstadoOrdenDto } from './ordenes.dto';
import { OrdenesService } from './ordenes.service';

@Controller('ordenes')
export class OrdenesController {
  constructor(private s: OrdenesService) {}

  @Get()
  listar(@Query('estado') estado?: string, @Query('fecha') fecha?: string) {
    return this.s.listar(estado, fecha);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.s.obtener(id);
  }

  @Roles('ADMIN', 'EMPLEADO')
  @Post()
  crear(@Body() dto: CrearOrdenDto, @CurrentUser() u: AuthUser) {
    return this.s.crear(dto, u);
  }

  @Roles('ADMIN', 'EMPLEADO')
  @Patch(':id/estado')
  estado(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EstadoOrdenDto,
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.cambiarEstado(id, dto.estado, u);
  }

  @Roles('ADMIN', 'EMPLEADO')
  @Post(':id/cobrar')
  cobrar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CobrarOrdenDto,
    @CurrentUser() u: AuthUser,
  ) {
    return this.s.cobrar(id, dto, u);
  }
}
