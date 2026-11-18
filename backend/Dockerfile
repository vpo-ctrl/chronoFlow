FROM node:22-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY package*.json ./
COPY src src
COPY scripts scripts
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production CHRONOFLOW_DB_PATH=/data/chronoflow.db PORT=8793
EXPOSE 8793
CMD ["sh", "-c", "node scripts/migrate.js && node src/server.js"]
