import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../common/decorators';
import { cloudinaryStorage } from '../cloudinary/cloudinary.storage';
import { DisponibleDto, ProductoDto, RecetaDto } from './productos.dto';
import { ProductosService } from './productos.service';

@Controller('productos')
export class ProductosController {
  constructor(private s: ProductosService) {}

  @Get() listar(@Query('categoria') categoria?: string, @Query('disponible') disponible?: string, @Query('q') q?: string) {
    return this.s.listar({ categoria, disponible, q });
  }
  @Get(':id') obtener(@Param('id', ParseIntPipe) id: number) { return this.s.obtener(id); }
  @Roles('ADMIN') @Post() crear(@Body() dto: ProductoDto) { return this.s.crear(dto); }
  @Roles('ADMIN') @Put(':id') actualizar(@Param('id', ParseIntPipe) id: number, @Body() dto: ProductoDto) { return this.s.actualizar(id, dto); }
  @Roles('ADMIN') @Delete(':id') eliminar(@Param('id', ParseIntPipe) id: number) { return this.s.eliminar(id); }

  // Solo el administrador edita el catálogo (el empleado reporta faltantes desde Insumos)
  @Roles('ADMIN') @Patch(':id/disponible')
  disponible(@Param('id', ParseIntPipe) id: number, @Body() dto: DisponibleDto) { return this.s.disponible(id, dto.disponible); }

  // multipart/form-data, campo "imagen"
  @Roles('ADMIN')
  @Post(':id/imagen')
  @UseInterceptors(
    FileInterceptor('imagen', {
      storage: cloudinaryStorage,
    }),
  )
  imagen(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Falta el archivo "imagen"');
    }

    return this.s.imagen(id, file.path);
  }

  @Get(':id/receta') verReceta(@Param('id', ParseIntPipe) id: number) { return this.s.verReceta(id); }
  @Roles('ADMIN') @Put(':id/receta') receta(@Param('id', ParseIntPipe) id: number, @Body() dto: RecetaDto) { return this.s.guardarReceta(id, dto); }
}
