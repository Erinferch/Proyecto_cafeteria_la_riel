FROM node:20-alpine AS build

WORKDIR /build
COPY backend/package*.json ./
RUN npm ci
COPY backend/tsconfig*.json backend/nest-cli.json ./
COPY backend/src ./src
RUN npm run build

FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY --from=build /build/dist ./dist
RUN mkdir -p /app/uploads

EXPOSE 4000
CMD ["node", "dist/main.js"]
