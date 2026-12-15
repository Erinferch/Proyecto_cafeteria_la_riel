import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { Roles } from '../common/decorators';
import { CategoriaDto } from './categorias.dto';
import { CategoriasService } from './categorias.service';

@Controller('categorias')
export class CategoriasController {
  constructor(private s: CategoriasService) {}
  @Get() listar() { return this.s.listar(); }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) { return this.s.obtener(id); }
  @Roles('ADMIN') @Post() crear(@Body() dto: CategoriaDto) { return this.s.crear(dto); }
  @Roles('ADMIN') @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: CategoriaDto) { return this.s.actualizar(id, dto); }
  @Roles('ADMIN') @Delete(':id') eliminar(@Param('id', ParseIntPipe) id: number) { return this.s.eliminar(id); }
}
