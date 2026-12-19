FROM node:22-alpine
WORKDIR /app
COPY server.js ./
COPY test ./test
COPY public ./public
ENV PORT=4700 DATA_DIR=/data VAULT_DIR=/vault NODE_ENV=production
RUN mkdir -p /data /vault && chown -R node:node /data
USER node
EXPOSE 4700
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:4700/health || exit 1
CMD ["node", "server.js"]
