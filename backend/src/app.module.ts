import './common/pg-types';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DbExceptionFilter } from './common/db-exception.filter';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { AuthModule } from './auth/auth.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { CategoriasModule } from './categorias/categorias.module';
import { ProductosModule } from './productos/productos.module';
import { InsumosModule } from './insumos/insumos.module';
import { VentasModule } from './ventas/ventas.module';
import { ReportesModule } from './reportes/reportes.module';
import { MenuModule } from './menu/menu.module';
import { OrdenesModule } from './ordenes/ordenes.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        type: 'postgres' as const,
        url: c.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        // synchronize crea/actualiza las tablas a partir de las entidades (útil en desarrollo)
        synchronize: true,
        // Fechas y horas de las ventas en hora de Bolivia
        extra: { options: '-c timezone=America/La_Paz' },
      }),
    }),
    AuthModule, UsuariosModule, CategoriasModule, ProductosModule, InsumosModule, VentasModule, OrdenesModule, ReportesModule, MenuModule, CloudinaryModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },   // exige token
    { provide: APP_GUARD, useClass: RolesGuard },     // valida rol
    { provide: APP_FILTER, useClass: DbExceptionFilter },
  ],
})
export class AppModule {}
