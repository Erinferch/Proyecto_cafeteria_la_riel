import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

export class ProductoDto {
  @IsString() @MaxLength(100) nom_producto: string;
  @IsOptional() @IsString() @MaxLength(300) descripcion?: string;
  @IsNumber() @Min(0) precio_producto: number;
  @IsOptional() @IsString() @MaxLength(500) imagen?: string;
  @IsOptional() @IsString() @MaxLength(255) imagen_public_id?: string;
  @IsOptional() @IsBoolean() disponible?: boolean;
  @IsInt() id_categoria: number;
}
export class DisponibleDto { @IsBoolean() disponible: boolean; }

export class ItemRecetaDto {
  @IsInt() id_insumo: number;
  @IsNumber() @Min(0.001) cantidad: number;
}
export class RecetaDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ItemRecetaDto) items: ItemRecetaDto[];
}
