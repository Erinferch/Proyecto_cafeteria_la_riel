import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import * as crypto from 'crypto';

const storage = diskStorage({
  destination: join(process.cwd(), 'uploads'),
  filename: (_req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${extname(file.originalname).toLowerCase()}`),
});

const opciones = (mimes: string[], maxMb: number) => ({
  storage,
  limits: { fileSize: maxMb * 1024 * 1024 },
  fileFilter: (_req: any, file: Express.Multer.File, cb: any) =>
    mimes.includes(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Tipo de archivo no permitido'), false),
});

export const imagenOptions = opciones(['image/jpeg', 'image/png', 'image/webp'], 3);
export const pdfOptions = opciones(['application/pdf'], 10);
