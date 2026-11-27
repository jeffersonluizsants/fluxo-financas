# 1) Dependências de produção (imagem completa, com ferramentas de build
#    para compilar o better-sqlite3 caso não haja binário pré-compilado)
FROM node:20-bookworm AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# 2) Build da interface (TypeScript + Vite)
FROM node:20-bookworm AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# 3) Imagem final, enxuta
FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3001 \
    HOST=0.0.0.0 \
    DATA_DIR=/app/data
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY --from=build /app/dist ./dist
COPY server ./server
RUN mkdir -p /app/data
EXPOSE 3001
VOLUME ["/app/data"]
CMD ["node", "server/index.js"]
