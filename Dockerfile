FROM node:24.24.0-slim AS dependencies
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/payments-api/package.json apps/payments-api/
COPY packages/contracts/package.json packages/contracts/
COPY experiments/package.json experiments/
RUN pnpm install --frozen-lockfile --prod
COPY packages/contracts/src packages/contracts/src

FROM dependencies AS payments-api
COPY apps/payments-api/src apps/payments-api/src
USER node
CMD ["node", "apps/payments-api/src/main.ts"]

FROM dependencies AS credentials
COPY scripts/generate-credentials.ts scripts/
CMD ["node", "scripts/generate-credentials.ts"]

FROM dependencies AS experiments
COPY experiments experiments
USER node
CMD ["node", "experiments/run.ts"]
