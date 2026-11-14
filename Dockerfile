FROM node:22-bookworm-slim AS base

# Install basic system utilities required by scripts and healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
	ca-certificates \
	curl \
	bash \
	&& rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies for webapp/ and database/ first (cached layer)
COPY package.json ./
COPY webapp/package*.json ./webapp/
COPY database/package*.json ./database/

RUN cd /app/webapp && npm install --no-audit --no-fund \
	&& cd /app/database && npm install --no-audit --no-fund

# Copy the rest of the monorepo
COPY . .

# Remove any accidental webapp/.env* files and normalize shell script line endings
RUN rm -f /app/webapp/.env /app/webapp/.env.local /app/webapp/.env.development /app/webapp/.env.production \
	&& sed -i 's/\r$//' /app/setup.sh /app/start.sh /app/db-setup.sh 2>/dev/null || true \
	&& chmod +x /app/setup.sh /app/start.sh /app/db-setup.sh

# Accept in-memory environment variables passed by Railway during image build (optional; also supported at runtime via /api/env)
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_REVISION_STORAGE_BUCKET
ARG NEXT_PUBLIC_REVISION_BUCKET
ARG SUPABASE_URL
ARG SUPABASE_ANON_KEY
ARG REVISION_STORAGE_BUCKET
ARG REVISION_BUCKET

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Build the unified Next.js server in webapp/
RUN cd /app/webapp && npm run build

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

WORKDIR /app

# Start the application (reads root .env if present or in-memory variables from Railway)
CMD ["bash", "/app/start.sh", "--no-build"]
