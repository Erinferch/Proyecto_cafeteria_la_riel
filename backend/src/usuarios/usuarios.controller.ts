import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { ActualizarUsuarioDto, CrearUsuarioDto, EstadoUsuarioDto } from './usuarios.dto';
import { UsuariosService } from './usuarios.service';

@Roles('ADMIN')
@Controller('usuarios')
export class UsuariosController {
  constructor(private s: UsuariosService) {}

  @Get('roles') roles() { return this.s.listarRoles(); }
  @Get() listar() { return this.s.listar(); }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) { return this.s.obtener(id); }
  @Post() crear(@Body() dto: CrearUsuarioDto) { return this.s.crear(dto); }
  @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarUsuarioDto, @CurrentUser() u: AuthUser) {
    return this.s.actualizar(id, dto, u.id);
  }
  @Patch(':id/estado')
  estado(@Param('id', ParseIntPipe) id: number, @Body() dto: EstadoUsuarioDto, @CurrentUser() u: AuthUser) {
    return this.s.cambiarEstado(id, dto.activo, u.id);
  }
}
