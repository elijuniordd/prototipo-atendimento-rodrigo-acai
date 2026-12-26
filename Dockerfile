FROM node:22-slim AS montagem
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=montagem /app/package.json ./
COPY --from=montagem /app/node_modules ./node_modules
COPY --from=montagem /app/compartilhado ./compartilhado
COPY --from=montagem /app/server ./server
COPY --from=montagem /app/dist ./dist
EXPOSE 3000
CMD ["node", "server/index.js"]
