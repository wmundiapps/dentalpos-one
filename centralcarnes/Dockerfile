FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY web ./web
COPY tools ./tools
ENV NODE_ENV=production DATA_DIR=/data TRUST_PROXY=1
VOLUME ["/data"]
EXPOSE 3000
USER node
CMD ["node", "server/index.mjs"]
