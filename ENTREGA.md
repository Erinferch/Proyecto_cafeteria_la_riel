# Guía de entrega académica

## Objetivo

Desarrollar un sistema web para administrar una cafetería: productos,
categorías, menú, ventas, órdenes, inventario, usuarios y reportes de
**El Café de la Riel**.

## Evidencias funcionales

- Menú y navegación: `/menu`.
- CRUD con eliminación lógica: usuarios mediante activación/desactivación
  (`estado`).
- React + TypeScript en `frontend/`.
- NestJS + TypeORM + PostgreSQL en `backend/`.
- Validaciones: `class-validator`, `ValidationPipe` y validaciones de formularios.
- PDFs: `/api/reportes/ventas-diarias/pdf` y `/api/menu/carta-pdf`.
- Gráficos: reporte de ventas por rango y productos más vendidos.
- Contraseñas: indicador débil/intermedia/fuerte y hash bcrypt.
- Autenticación: JWT, roles ADMIN/EMPLEADO y CAPTCHA visual.
- Bloqueo: 3 intentos fallidos durante 15 minutos.
- Recuperación: enlace y códigos enviados por SMTP.
- Logs: `/api/auth/access-logs` para ADMIN.
- Responsive: estilos mobile en `frontend/src/styles/index.css`.
- Swagger: `/api/docs`.
- Docker: `docker-compose.yml`.
- Kubernetes: manifiestos en `k8s/`.

## Enlaces para completar

```text
Repositorio GitHub: https://github.com/USUARIO/cafe-riel
Aplicación publicada: https://DOMINIO-FRONTEND
API publicada: https://DOMINIO-BACKEND
Swagger: https://DOMINIO-BACKEND/api/docs
```

No subas `.env`, contraseñas, tokens JWT, claves SMTP ni secretos de
Cloudinary al repositorio.
