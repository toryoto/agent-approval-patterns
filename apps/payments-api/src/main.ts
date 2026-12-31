import { readFileSync } from "node:fs";
import { serve } from "@hono/node-server";
import { createAccessTokenVerifier } from "./authorization/access-token.ts";
import { Ledger } from "./ledger.ts";
import { createRoutes } from "./routes.ts";

const PORT = 5000;

const ledger = new Ledger(readRequiredEnv("DATABASE_PATH"));
const routes = createRoutes({
  ledger,
  verifyAccessToken: createAccessTokenVerifier({
    issuer: readRequiredEnv("TOKEN_ISSUER"),
    audience: readRequiredEnv("TOKEN_AUDIENCE"),
    jwks: JSON.parse(readFileSync(readRequiredEnv("JWKS_PATH"), "utf8")),
  }),
});

const server = serve({ fetch: routes.fetch, port: PORT }, ({ port }) => {
  console.log(`payments-api listening on port ${port}`);
});

// コンテナの PID 1 では SIGTERM の既定動作が無効なため、明示的に終了する。
process.once("SIGTERM", () => server.close(() => ledger.close()));

function readRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`環境変数 ${name} は必須だが、設定されていない`);
  }
  return value;
}
