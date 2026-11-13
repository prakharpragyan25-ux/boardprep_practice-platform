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

 # Normalize shell script line endings and permissions

RUN sed -i 's/\r$//' /app/setup.sh /app/start.sh /app/db-setup.sh 2>/dev/null || true \
	&& chmod +x /app/setup.sh /app/start.sh /app/db-setup.sh

# Build the unified Next.js server in webapp/

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

RUN cd /app/webapp && npm run build

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

WORKDIR /app/webapp

# Start the application

CMD ["bash", "/app/start.sh", "--no-build"]
