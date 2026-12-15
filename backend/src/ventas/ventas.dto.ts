import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsIn, IsInt, Min, ValidateNested } from 'class-validator';

export class ItemVentaDto {
  @IsInt() id_producto: number;
  @IsInt() @Min(1) cantidad: number;
}
export class CrearVentaDto {
  @IsIn(['EFECTIVO', 'QR'], { message: 'metodo_pago debe ser EFECTIVO o QR' }) metodo_pago: string;
  @IsArray() @ArrayMinSize(1, { message: 'La venta necesita al menos un producto' })
  @ValidateNested({ each: true }) @Type(() => ItemVentaDto) items: ItemVentaDto[];
}
