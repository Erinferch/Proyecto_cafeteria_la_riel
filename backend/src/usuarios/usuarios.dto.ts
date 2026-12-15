import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsEmail, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CrearUsuarioDto {
  @IsString() @MaxLength(60) nombre: string;
  @IsString() @MaxLength(60) apellido: string;
  @IsEmail() correo: string;
  @IsString() @MinLength(8, { message: 'La contraseña debe tener mínimo 8 caracteres' }) password: string;
  @IsInt() id_rol: number;
  @IsOptional() @IsBoolean() activo?: boolean;
}
export class ActualizarUsuarioDto extends PartialType(CrearUsuarioDto) {}
export class EstadoUsuarioDto { @IsBoolean() activo: boolean; }
