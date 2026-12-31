import { serve } from "@hono/node-server";
import { routes } from "./routes.ts";

const PORT = 5000;

const server = serve({ fetch: routes.fetch, port: PORT }, ({ port }) => {
  console.log(`payments-api listening on port ${port}`);
});

// コンテナの PID 1 では SIGTERM の既定動作が無効なため、明示的に終了する。
process.once("SIGTERM", () => server.close());
