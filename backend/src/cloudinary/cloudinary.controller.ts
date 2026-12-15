import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../common/decorators';
import cloudinary from './cloudinary.config';

@Controller('cloudinary')
export class CloudinaryController {
  @Roles('ADMIN')
  @Get('imagenes')
  async imagenes(@Query('q') q?: string) {
    const result = await cloudinary.api.resources({
      type: 'upload',
      resource_type: 'image',
      max_results: 100,
    });
    const query = (q || '').trim().toLowerCase();
    return (result.resources || [])
      .filter((r: any) => !query || `${r.public_id} ${r.display_name || ''}`.toLowerCase().includes(query))
      .map((r: any) => ({
        public_id: r.public_id,
        secure_url: r.secure_url,
        width: r.width,
        height: r.height,
        format: r.format,
      }));
  }
}
