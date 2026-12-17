import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  estado() {
    return { ok: true, service: 'cafe-riel-api', at: new Date().toISOString() };
  }
}
