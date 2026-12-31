FROM node:24.24.0-slim AS dependencies
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/gateway/package.json apps/gateway/
COPY apps/payments-api/package.json apps/payments-api/
COPY actors/agent/package.json actors/agent/
COPY actors/approver/package.json actors/approver/
COPY packages/contracts/package.json packages/contracts/
COPY experiments/package.json experiments/
RUN pnpm install --frozen-lockfile --prod
COPY packages/contracts/src packages/contracts/src

FROM dependencies AS credentials
COPY scripts/generate-credentials.ts scripts/
CMD ["node", "scripts/generate-credentials.ts"]

FROM dependencies AS payments-api
COPY apps/payments-api/src apps/payments-api/src
USER node
CMD ["node", "apps/payments-api/src/main.ts"]

FROM dependencies AS gateway
COPY apps/gateway/src apps/gateway/src
USER node
CMD ["node", "apps/gateway/src/main.ts"]

FROM dependencies AS agent
COPY actors/agent/src actors/agent/src
USER node
CMD ["node", "actors/agent/src/main.ts"]

FROM dependencies AS approver
COPY actors/approver/src actors/approver/src
USER node
CMD ["node", "actors/approver/src/main.ts"]

FROM dependencies AS experiments
COPY experiments experiments
USER node
CMD ["node", "experiments/run.ts"]
