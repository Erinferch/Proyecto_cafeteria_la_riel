import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/decorators';
import { VentasService } from './ventas.service';

@Controller('ventas')
export class VentasController {
  constructor(private s: VentasService) {}

  @Get() listar(
    @CurrentUser() u: AuthUser,
    @Query('fecha') fecha?: string,
    @Query('metodo_pago') metodo_pago?: string,
  ) {
    return this.s.listar(u, fecha, metodo_pago);
  }

  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number, @CurrentUser() u: AuthUser) {
    return this.s.obtener(id, u);
  }
}
