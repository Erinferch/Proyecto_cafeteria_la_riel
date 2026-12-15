import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';

// Traduce errores de PostgreSQL a respuestas HTTP claras
@Catch(QueryFailedError)
export class DbExceptionFilter implements ExceptionFilter {
  catch(e: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    const code = e.driverError?.code;
    if (code === '23505') return res.status(409).json({ statusCode: 409, message: 'Ya existe un registro con ese valor' });
    if (code === '23503') return res.status(409).json({ statusCode: 409, message: 'Operación no permitida: hay registros relacionados' });
    if (code === '23514') return res.status(400).json({ statusCode: 400, message: 'Un valor no cumple las restricciones' });
    console.error(e);
    return res.status(500).json({ statusCode: 500, message: 'Error interno del servidor' });
  }
}
