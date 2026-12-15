import { IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';
export class CrearReporteDto {
  @IsInt() id_insumo: number;
  @IsOptional() @IsNumber() @Min(0) cant_observada?: number;
  @IsOptional() @IsString() @MaxLength(300) descripcion?: string;
}
export class EstadoReporteDto {
  @IsIn(['PENDIENTE', 'REVISADO', 'ATENDIDO']) estado: string;
}
export class RangoDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'desde debe tener formato YYYY-MM-DD' }) desde: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'hasta debe tener formato YYYY-MM-DD' }) hasta: string;
}
