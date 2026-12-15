import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const ESTADOS_INSUMO = ['AGOTADO', 'POR_AGOTARSE', 'COMPRADO'] as const;

export class InsumoDto {
  @IsString() @MaxLength(100) nom_insumo: string;
  @IsOptional() @IsString() @MaxLength(200) descripcion?: string;
  @IsString() @MaxLength(20) unidad_medida: string;
  @IsNumber() @Min(0) stock_actual: number;
  @IsNumber() @Min(0) stock_minimo: number;
  @IsOptional() @IsBoolean() activo?: boolean;
  @IsOptional() @IsIn([...ESTADOS_INSUMO]) estado_manual?: string;
}

export class EstadoInsumoDto {
  @IsIn([...ESTADOS_INSUMO], { message: 'Estado de insumo no válido' }) estado: string;
}
