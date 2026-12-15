import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
export class CategoriaDto {
  @IsString() @MaxLength(60) nom_categoria: string;
  @IsOptional() @IsString() @MaxLength(200) descripcion?: string;
  @IsOptional() @IsInt() id_menu?: number;
}
