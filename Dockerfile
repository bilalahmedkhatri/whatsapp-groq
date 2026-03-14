# ====================== UPDATED DOCKERFILE (full file) ======================

# comment for creating new image from whatsapp-bot:prod-1.1.0
# FROM node:20-slim AS base
FROM whatsapp-bot:prod-1.1.0


# comment for creating new image from whatsapp-bot:prod-1.1.0
# Install ONLY the minimal Chromium + fonts + dependencies
# RUN apt-get update && apt-get install -y --no-install-recommends \
#     ca-certificates \
#     fonts-liberation \
#     libasound2 \
#     libatk-bridge2.0-0 \
#     libatk1.0-0 \
#     libcups2 \
#     libdbus-1-3 \
#     libexpat1 \
#     libfontconfig1 \
#     libgbm1 \
#     libglib2.0-0 \
#     libgtk-3-0 \
#     libnspr4 \
#     libnss3 \
#     libpango-1.0-0 \
#     libpangocairo-1.0-0 \
#     libstdc++6 \
#     libx11-6 \
#     libx11-xcb1 \
#     libxcb1 \
#     libxcomposite1 \
#     libxcursor1 \
#     libxdamage1 \
#     libxext6 \
#     libxfixes3 \
#     libxi6 \
#     libxrandr2 \
#     libxrender1 \
#     libxss1 \
#     libxtst6 \
#     wget \
#     xdg-utils \
#     chromium \
#     fonts-freefont-ttf \
#     curl \
#     && rm -rf /var/lib/apt/lists/*

# comment for creating new image from whatsapp-bot:prod-1.1.0
# ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
#     PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
#     NODE_ENV=production

WORKDIR /usr/src/app

# === FIXED LINE BELOW ===
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
# ========================

# Copy only the source files you actually need
COPY index.js ./
COPY db.js ./
COPY test_url.js ./
COPY .env ./

# Create session + cache directories (no chown needed)
RUN mkdir -p /usr/src/app/.wwebjs_auth /home/node/.cache

# RUN mkdir -p /usr/src/app/.wwebjs_auth /home/node/.cache \
#     && chown -R node:node /usr/src/app /home/node

USER node

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8080/ || exit 1

EXPOSE 8080

CMD ["npm", "start"]