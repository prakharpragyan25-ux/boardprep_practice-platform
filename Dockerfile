FROM node:22-bookworm-slim AS base

# Install basic system utilities required by scripts and healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
	ca-certificates \
	curl \
	bash \
	&& rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . .

# Normalize shell script line endings and permissions
RUN sed -i 's/\r$//' /app/setup.sh /app/start.sh /app/db-setup.sh \
	&& chmod +x /app/setup.sh /app/start.sh /app/db-setup.sh

# Run the project setup, then build the unified Next.js server.
RUN bash /app/setup.sh

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

RUN npm --prefix /app/webapp run build

EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

WORKDIR /app/webapp

# Start the application
CMD ["bash", "/app/start.sh", "--no-build"]
