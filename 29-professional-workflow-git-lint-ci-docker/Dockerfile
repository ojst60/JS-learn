# syntax=docker/dockerfile:1
# §9 Multi-stage build: install → build → a small runtime image with no dev dependencies, no source,
# running as a non-root user. Real monorepos use the same shape, one stage per workspace.

################# deps: only manifests first, so this layer is cached until a package.json changes
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/format/package.json packages/format/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --ignore-scripts

################# build: now the source; dev dependencies are available here
FROM deps AS build
COPY . .
RUN npm run build

################# runtime: copy only what the server needs
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
USER node
COPY --from=build --chown=node:node /app/apps/web/dist ./dist
COPY --from=build --chown=node:node /app/apps/web/package.json ./
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "dist/server.js"]
