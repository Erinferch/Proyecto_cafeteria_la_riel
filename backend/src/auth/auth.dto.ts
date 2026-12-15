import { IsBoolean, IsEmail, IsOptional, IsString, IsUrl, Length, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;

  @IsOptional()
  @IsString()
  @Length(0, 100)
  password?: string;

  @IsOptional()
  @IsString()
  captchaId?: string;

  @IsOptional()
  @IsString()
  captchaAnswer?: string;
}

export class RegisterDto {
  @IsString() @Length(1, 150)
  nombre: string;

  @IsString() @Length(1, 150)
  apellido: string;

  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;

  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;

  @IsOptional() @IsBoolean()
  aceptaTerminos?: boolean;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;
}

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  actual: string;

  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  nueva: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(150) nombre?: string;
  @IsOptional() @IsString() @MaxLength(150) apellido?: string;
  @IsOptional() @IsEmail() correo?: string;
  @IsOptional() @IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(500) foto_url?: string | null;
}

export class RequestPasswordCodeDto {
  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;
}

export class ConfirmPasswordCodeDto {
  @IsEmail({}, { message: 'Correo inválido' })
  correo: string;

  @IsString()
  @Length(6, 6, { message: 'El código debe tener 6 dígitos' })
  code: string;

  @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;
}

export class SendEmailCodeDto {
  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  correo?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  email?: string;
}

export class VerifyEmailCodeDto {
  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  correo?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Correo inválido' })
  email?: string;

  @IsString()
  @Length(6, 6, { message: 'El código debe tener 6 dígitos' })
  code: string;
}
