import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ItemOrdenDto {
  @IsInt() id_producto: number;
  @IsInt() @Min(1) cantidad: number;
}

export class CrearOrdenDto {
  @IsOptional() @IsString() @MaxLength(80) cliente?: string;
  @IsOptional() @IsString() @MaxLength(300) nota?: string;
  @IsArray()
  @ArrayMinSize(1, { message: 'La orden necesita al menos un producto' })
  @ValidateNested({ each: true })
  @Type(() => ItemOrdenDto)
  items: ItemOrdenDto[];
}

export class EstadoOrdenDto {
  @IsIn(['PENDIENTE', 'POR_COBRAR', 'ANULADA'], {
    message: 'estado no válido para una orden',
  })
  estado: string;
}

export class CobrarOrdenDto {
  @IsIn(['EFECTIVO', 'QR'], { message: 'metodo_pago debe ser EFECTIVO o QR' })
  metodo_pago: string;
  @IsOptional()
  @IsNumber()
  @Min(0)
  monto_recibido?: number;
}
