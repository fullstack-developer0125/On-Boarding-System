# syntax=docker/dockerfile:1.7

# ──────── Builder stage ────────
FROM node:20-bookworm-slim AS builder

WORKDIR /app

# System dependencies for Prisma + native modules
RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install dependencies (skip Puppeteer's bundled Chromium — we use system Chromium)
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --include=dev

# Switch Prisma to PostgreSQL for production (local dev keeps SQLite)
RUN sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma

# Build the Next.js app
COPY . .
RUN npx prisma generate
RUN npm run build

# Drop dev dependencies for the runtime image
RUN npm prune --omit=dev


# ──────── Runtime stage ────────
FROM node:20-bookworm-slim AS runner

WORKDIR /app

# Install Chromium and the libraries Puppeteer needs at runtime
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-noto-color-emoji \
    fonts-ipafont-gothic \
    fonts-wqy-zenhei \
    libnss3 \
    libgbm1 \
    libasound2 \
    libxkbcommon0 \
    libdrm2 \
    libxrandr2 \
    libxss1 \
    libxtst6 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libpango-1.0-0 \
    libcairo2 \
    libatk1.0-0 \
    libatk-bridge2.0-0 \
    libcups2 \
    ca-certificates \
    openssl \
    tini \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV PORT=3000
ENV STORAGE_DIR=/data/storage

# Copy built app from the builder stage
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.mjs ./next.config.mjs

# Render mounts a persistent disk at /data — make sure it exists at boot
RUN mkdir -p /data/storage

EXPOSE 3000

# tini is PID 1, then sync the database schema and start the server.
# `db push` is idempotent and works without migration history.
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "-c", "npx prisma db push --accept-data-loss --skip-generate && node node_modules/next/dist/bin/next start -p ${PORT:-3000} -H 0.0.0.0"]
