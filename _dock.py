import os, textwrap

# backend Dockerfile
open(r'C:\Cafe_Riel\backend\Dockerfile','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    FROM node:20-alpine AS build
    WORKDIR /app
    COPY package*.json ./
    RUN npm ci
    COPY tsconfig*.json nest-cli.json ./
    COPY src ./src
    RUN npm run build

    FROM node:20-alpine
    WORKDIR /app
    ENV NODE_ENV=production
    COPY package*.json ./
    RUN npm ci --omit=dev
    COPY --from=build /app/dist ./dist
    EXPOSE 4000
    CMD ["node", "dist/main.js"]
"""))
open(r'C:\Cafe_Riel\backend\.dockerignore','w',encoding='utf-8',newline='\n').write("node_modules\ndist\n.env\nuploads\n*.log\n")

# frontend Dockerfile
open(r'C:\Cafe_Riel\frontend\Dockerfile','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    FROM node:20-alpine AS build
    WORKDIR /app
    COPY package*.json ./
    RUN npm ci
    COPY . .
    ARG VITE_API_URL=http://localhost:4000/api
    ENV VITE_API_URL=$VITE_API_URL
    RUN npm run build

    FROM nginx:alpine
    COPY nginx.conf /etc/nginx/conf.d/default.conf
    COPY --from=build /app/dist /usr/share/nginx/html
    EXPOSE 80
    CMD ["nginx", "-g", "daemon off;"]
"""))
open(r'C:\Cafe_Riel\frontend\.dockerignore','w',encoding='utf-8',newline='\n').write("node_modules\ndist\n.env\n")
open(r'C:\Cafe_Riel\frontend\nginx.conf','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    server {
      listen 80;
      server_name _;
      root /usr/share/nginx/html;
      index index.html;

      location / {
        try_files $uri $uri/ /index.html;
      }
    }
"""))

# docker-compose
open(r'C:\Cafe_Riel\docker-compose.yml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    services:
      db:
        image: postgres:16-alpine
        environment:
          POSTGRES_DB: cafe_riel
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
        ports:
          - "5432:5432"
        volumes:
          - postgres_data:/var/lib/postgresql/data
        healthcheck:
          test: ["CMD-SHELL", "pg_isready -U postgres -d cafe_riel"]
          interval: 5s
          timeout: 5s
          retries: 10

      backend:
        build: ./backend
        environment:
          PORT: 4000
          DATABASE_URL: postgresql://postgres:postgres@db:5432/cafe_riel
          JWT_SECRET: cambia_esto_por_un_secreto_largo
          JWT_EXPIRES_IN: 8h
          CORS_ORIGIN: http://localhost:5173
          FRONTEND_URL: http://localhost:5173
          COOKIE_SECURE: "false"
          NODE_ENV: production
          # SMTP (opcional, para enviar códigos por correo real)
          # SMTP_HOST: smtp.gmail.com
          # SMTP_PORT: 587
          # SMTP_SECURE: "false"
          # SMTP_USER: tu_correo@gmail.com
          # SMTP_PASS: tu_contraseña_de_aplicacion
          # SMTP_FROM: tu_correo@gmail.com
          # SMTP_FROM_NAME: "Café La Riel"
          # BRAND_LOGO_URL: https://...
        ports:
          - "4000:4000"
        depends_on:
          db:
            condition: service_healthy

      frontend:
        build:
          context: ./frontend
          args:
            VITE_API_URL: http://localhost:4000/api
        ports:
          - "5173:80"
        depends_on:
          - backend

    volumes:
      postgres_data:
"""))

os.makedirs(r'C:\Cafe_Riel\k8s', exist_ok=True)
open(r'C:\Cafe_Riel\k8s\namespace.yaml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    apiVersion: v1
    kind: Namespace
    metadata:
      name: cafe-riel
"""))
open(r'C:\Cafe_Riel\k8s\config-secret.yaml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    apiVersion: v1
    kind: ConfigMap
    metadata:
      name: cafe-riel-config
      namespace: cafe-riel
    data:
      PORT: "4000"
      JWT_EXPIRES_IN: "8h"
      CORS_ORIGIN: "http://localhost:5173"
      FRONTEND_URL: "http://localhost:5173"
      COOKIE_SECURE: "false"
      NODE_ENV: "production"
    ---
    apiVersion: v1
    kind: Secret
    metadata:
      name: cafe-riel-secret
      namespace: cafe-riel
    type: Opaque
    stringData:
      DATABASE_URL: "postgresql://postgres:postgres@postgres:5432/cafe_riel"
      JWT_SECRET: "cambia_esto_por_un_secreto_largo"
      # SMTP_PASS: "tu_contraseña_de_aplicacion"
"""))
open(r'C:\Cafe_Riel\k8s\postgres.yaml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: postgres
      namespace: cafe-riel
    spec:
      replicas: 1
      selector:
        matchLabels:
          app: postgres
      template:
        metadata:
          labels:
            app: postgres
        spec:
          containers:
            - name: postgres
              image: postgres:16-alpine
              ports:
                - containerPort: 5432
              env:
                - name: POSTGRES_DB
                  value: cafe_riel
                - name: POSTGRES_USER
                  value: postgres
                - name: POSTGRES_PASSWORD
                  value: postgres
              volumeMounts:
                - name: postgres-data
                  mountPath: /var/lib/postgresql/data
          volumes:
            - name: postgres-data
              emptyDir: {}
    ---
    apiVersion: v1
    kind: Service
    metadata:
      name: postgres
      namespace: cafe-riel
    spec:
      selector:
        app: postgres
      ports:
        - port: 5432
          targetPort: 5432
"""))
open(r'C:\Cafe_Riel\k8s\backend.yaml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: cafe-riel-backend
      namespace: cafe-riel
    spec:
      replicas: 1
      selector:
        matchLabels:
          app: cafe-riel-backend
      template:
        metadata:
          labels:
            app: cafe-riel-backend
        spec:
          containers:
            - name: backend
              image: cafe-riel-backend:latest
              imagePullPolicy: IfNotPresent
              ports:
                - containerPort: 4000
              envFrom:
                - configMapRef:
                    name: cafe-riel-config
                - secretRef:
                    name: cafe-riel-secret
    ---
    apiVersion: v1
    kind: Service
    metadata:
      name: cafe-riel-backend
      namespace: cafe-riel
    spec:
      selector:
        app: cafe-riel-backend
      ports:
        - port: 4000
          targetPort: 4000
      type: ClusterIP
"""))
open(r'C:\Cafe_Riel\k8s\frontend.yaml','w',encoding='utf-8',newline='\n').write(textwrap.dedent("""\
    apiVersion: apps/v1
    kind: Deployment
    metadata:
      name: cafe-riel-frontend
      namespace: cafe-riel
    spec:
      replicas: 1
      selector:
        matchLabels:
          app: cafe-riel-frontend
      template:
        metadata:
          labels:
            app: cafe-riel-frontend
        spec:
          containers:
            - name: frontend
              image: cafe-riel-frontend:latest
              imagePullPolicy: IfNotPresent
              ports:
                - containerPort: 80
    ---
    apiVersion: v1
    kind: Service
    metadata:
      name: cafe-riel-frontend
      namespace: cafe-riel
    spec:
      selector:
        app: cafe-riel-frontend
      ports:
        - port: 80
          targetPort: 80
      type: NodePort
"""))
print('ok')
