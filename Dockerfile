FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN pip3 install --no-cache-dir --break-system-packages \
    edge-tts \
    pypdf

WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
COPY data ./data

RUN mkdir -p /app/data/media /app/data/inbox /app/data/lectures /app/data/auth_info /app/tmp \
  && chmod -R 777 /app/data /app/tmp

ENV PORT=10000 \
    BIND_HOST=0.0.0.0 \
    WA_TRANSPORT=telegram \
    TIMEZONE=Africa/Cairo \
    BOT_NAME="NASU AI" \
    NODE_ENV=production

EXPOSE 10000

CMD ["npx", "tsx", "src/index.ts"]
