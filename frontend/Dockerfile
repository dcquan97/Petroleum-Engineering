ARG NODE_VERSION=24.24.0
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
COPY frontend/ ./
# Temporary build diagnostics for the independent P0 runner.
RUN npm ci && sh scripts/build-diagnostic.sh

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NITRO_HOST=0.0.0.0 NITRO_PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
