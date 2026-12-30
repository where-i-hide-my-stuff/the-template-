FROM node:24-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Has every tool needed to build. Only what is copied below is published
FROM base AS build
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
# Downloads are kept between builds, so a retry after a lost connection is quick
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# After building, the tools that the running app does not need are removed
RUN npm run build && npm prune --omit=dev

FROM base
COPY package.json ./
COPY api/package.json api/
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/api/node_modules api/node_modules
COPY --from=build /app/api/dist api/dist
COPY --from=build /app/web/dist web/dist
COPY api/prisma api/prisma
COPY api/prisma.config.ts api/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
USER node
EXPOSE 3000
# Applies new database migrations, then starts the app
CMD ["sh", "-c", "npm run db:deploy -w api && exec node api/dist/main.js"]
