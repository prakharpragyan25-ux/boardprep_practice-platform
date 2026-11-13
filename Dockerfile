FROM node:22-bookworm-slim AS base

# Install basic system utilities required by scripts and healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
	ca-certificates \
	curl \
	bash \
	&& rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . .

# Accept Railway / Docker build-time environment variables
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_REVISION_STORAGE_BUCKET
ARG NEXT_PUBLIC_REVISION_BUCKET
ARG SUPABASE_URL
ARG SUPABASE_SERVICE_ROLE_KEY
ARG REVISION_STORAGE_BUCKET
ARG REVISION_BUCKET
ARG SUPABASE_REVISION_BUCKET
ARG SUPABASE_STORAGE_BUCKET
ARG GEMINI_API_KEY
ARG AI_API_KEY
ARG PRIMARY_GEMINI_MODEL
ARG GEMINI_MODEL
ARG ADMIN_ACCESS_KEY
ARG ADMIN_SESSION_SECRET
ARG DATABASE_URL
ARG SERVER_CACHE_DISK
ARG BOARDPREP_DEMO_LOGIN
ARG RAILWAY_ENVIRONMENT
ARG RAILWAY_PROJECT_ID
ARG RAILWAY_SERVICE_ID

# Normalize shell script line endings and permissions
RUN sed -i 's/\r$//' /app/setup.sh /app/start.sh /app/db-setup.sh \
	&& chmod +x /app/setup.sh /app/start.sh /app/db-setup.sh

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Run the project setup, then build the unified Next.js server.
RUN bash /app/setup.sh

RUN npm --prefix /app/webapp run build

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

WORKDIR /app/webapp

# Start the application
CMD ["bash", "/app/start.sh", "--no-build"]
