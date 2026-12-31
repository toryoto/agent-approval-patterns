FROM node:24.24.0-slim
WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/payments-api/package.json apps/payments-api/
RUN pnpm install --frozen-lockfile --prod

COPY apps/payments-api/src apps/payments-api/src

USER node
WORKDIR /app/apps/payments-api
CMD ["node", "src/main.ts"]
