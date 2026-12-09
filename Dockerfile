# 1. Construit l'appli (fichiers statiques dans dist/).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# 2. Serveur Node : comptes, synchronisation (SQLite intégré à Node), appli,
#    et assistants (SDK Claude, seule dépendance ; clé dans le secret Fly ANTHROPIC_API_KEY).
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NODE_NO_WARNINGS=1 PORT=8080 DB_PATH=/data/compagnie.db STATIC_DIR=/app/dist
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
COPY --from=build /app/dist ./dist
EXPOSE 8080
CMD ["node", "server/index.mjs"]
