FROM node:20-alpine

# Build tools required to compile better-sqlite3 native bindings
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Install dependencies (including devDeps — needed for drizzle-kit and tsx)
COPY package*.json ./
RUN npm ci

# Copy source and build Next.js
COPY . .
RUN npm run build

# Install tsx globally so the seed script can be run at startup
RUN npm install -g tsx

# Persistent volume will be mounted here
RUN mkdir -p /data

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=/data/leilon.db

EXPOSE 3000

# On every start: run migrations + data remediation (both idempotent), then serve
CMD ["sh", "-c", "npx tsx scripts/migrate.ts && npx tsx scripts/fix-legacy-upgrades.ts && node_modules/.bin/next start"]
