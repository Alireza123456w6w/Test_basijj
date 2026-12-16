FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund

COPY . .

ENV NODE_ENV=production
ENV PORT=3000
ENV PORTAL_DATA_DIR=/app/.data

RUN mkdir -p /app/.data && npm run build

EXPOSE 3000

CMD ["node", "server.ts"]
