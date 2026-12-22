# ==================================================
# ETAPA 1: Compilacion del frontend
# ==================================================

FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Instalar las versiones exactas del package-lock.
COPY package.json package-lock.json ./

RUN npm ci --no-audit --no-fund

# Copiar los archivos necesarios para Vite.
COPY index.html vite.config.js ./
COPY src/ ./src/
COPY public/ ./public/

# Mantener la API relativa al servidor.
ENV VITE_API_URL=/api

RUN npm run build


# ==================================================
# ETAPA 2: Servidor web
# ==================================================

FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

# Copiar exclusivamente la aplicacion compilada.
COPY --from=builder /app/dist/ /usr/share/nginx/html/

# Configuracion del servidor.
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
