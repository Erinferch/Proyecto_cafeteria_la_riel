# Despliegue en Kubernetes

Estos manifiestos están preparados para un clúster local (Minikube, Docker
Desktop) o un proveedor administrado.

## Aplicar

```bash
kubectl apply -f namespace.yaml
kubectl apply -f postgres-pvc.yaml
kubectl apply -f postgres.yaml
kubectl apply -f config-secret.yaml
kubectl apply -f backend.yaml
kubectl apply -f frontend.yaml
kubectl apply -f seed-job.yaml
```

Antes de aplicar `config-secret.yaml`, reemplaza:

- `REEMPLAZAR-FRONTEND`
- `CAMBIAR_PASSWORD`
- `CAMBIAR_POR_UN_SECRETO_LARGO`
- Credenciales SMTP y Cloudinary

La imagen del frontend se construye con `VITE_API_URL`, porque Vite incorpora
esa variable durante el build:

```bash
docker build --build-arg VITE_API_URL=https://URL-PUBLICA-BACKEND/api \
  -t cafe-riel-frontend:latest ./frontend
docker build -t cafe-riel-backend:latest ./backend
```

En un registro público reemplaza las imágenes `latest` de los deployments por
el nombre completo del registro, por ejemplo
`ghcr.io/usuario/cafe-riel-backend:1.0.0`.

## Obtener URLs

```bash
kubectl -n cafe-riel get services
kubectl -n cafe-riel get pods
```

El PostgreSQL usa un `PersistentVolumeClaim`; no uses `emptyDir` para datos
reales. El volumen de `uploads` del backend sigue siendo temporal; en
producción se recomienda conservar PDFs en almacenamiento de objetos o
Cloudinary.
