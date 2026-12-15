import { BadRequestException, Body, Controller, Get, Post, Put, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsString, MaxLength } from 'class-validator';
import { Response } from 'express';
import { Public, Roles } from '../common/decorators';
import { pdfOptions } from '../common/upload';
import { MenuService } from './menu.service';

class MenuDto { @IsString() @MaxLength(200) descripcion: string; }

@Controller('menu')
export class MenuController {
  constructor(private s: MenuService) {}
  @Public() @Get() obtener() { return this.s.obtener(); }
  @Public() @Get('carta-pdf')
  async cartaPdf(@Query('disposition') disposition: string | undefined, @Res() res: Response) {
    const pdf = await this.s.generarCartaPdf();
    const modo = disposition === 'attachment' ? 'attachment' : 'inline';
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${modo}; filename="carta-el-cafe-de-la-riel.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
    });
    res.end(pdf);
  }
  @Roles('ADMIN') @Put() actualizar(@Body() dto: MenuDto) { return this.s.actualizar(dto.descripcion); }

  // multipart/form-data, campo "menu_pdf"
  @Roles('ADMIN') @Post('pdf') @UseInterceptors(FileInterceptor('menu_pdf', pdfOptions))
  pdf(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Falta el archivo "menu_pdf"');
    return this.s.guardarPdf(`/uploads/${file.filename}`);
  }
}
