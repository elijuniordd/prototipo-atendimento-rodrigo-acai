FROM node:22-alpine AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencias AS compilacao
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
# Além das dependências de desenvolvimento, saem os binários para glibc (a imagem é Alpine, com musl)
# e o Playwright, que o npm mantém por ser dependência opcional do Next.
RUN npm run build && npm prune --omit=dev \
  && rm -rf .next/cache node_modules/@next/*-gnu node_modules/@img/sharp-linux-* node_modules/@img/sharp-libvips-linux-* \
    node_modules/@playwright node_modules/playwright node_modules/playwright-core

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false PORT=3000
COPY --from=compilacao /app/node_modules ./node_modules
COPY --from=compilacao /app/package.json /app/next.config.ts /app/tsconfig.json ./
COPY --from=compilacao /app/public ./public
COPY --from=compilacao /app/drizzle ./drizzle
COPY --from=compilacao /app/scripts ./scripts
COPY --from=compilacao /app/src ./src
COPY --from=compilacao --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT}/api/saude" || exit 1
# Migra o banco e troca o shell pelo servidor, para os sinais de parada chegarem nele.
CMD ["sh", "-c", "node_modules/.bin/tsx scripts/migrar.ts && exec node_modules/.bin/next start"]
