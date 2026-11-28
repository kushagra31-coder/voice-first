# Build context: repo root (npm workspaces).
FROM node:22-alpine
WORKDIR /app

# Skip downloading the test MongoDB binary inside the image.
ENV MONGOMS_DISABLE_POSTINSTALL=1

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @app/api --include-workspace-root=false --no-audit --no-fund

COPY packages/shared packages/shared
COPY apps/api apps/api

ENV NODE_ENV=production
EXPOSE 4000
CMD ["npm", "run", "start", "-w", "@app/api"]
