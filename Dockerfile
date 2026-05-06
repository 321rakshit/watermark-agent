# Use the official Playwright image — comes with Chromium + all OS deps preinstalled.
FROM mcr.microsoft.com/playwright:v1.59.1-jammy

WORKDIR /app

# Install dependencies first (better Docker layer caching).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

# Copy app source.
COPY agent.mjs server.mjs ./
COPY public ./public

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.mjs"]
