import { readFileSync } from "node:fs";
import { serve } from "@hono/node-server";
import { Approvals } from "./approvals.ts";
import { Policy } from "./policy.ts";
import { createRoutes } from "./routes.ts";
import { createUpstreamForwarder } from "./upstream.ts";

const PORT = 5000;
const PAYMENTS_API_URL = "http://payments-api:5000";

const routes = createRoutes({
  policy: new Policy(readFileSync("/manifest.yaml", "utf8")),
  approvals: new Approvals("/data/approvals.sqlite"),
  forwardToUpstream: createUpstreamForwarder(
    PAYMENTS_API_URL,
    readCredential("payments-api-token"),
  ),
  agentApiKey: readCredential("agent-api-key"),
  approverApiKey: readCredential("approver-api-key"),
});

serve({ fetch: routes.fetch, port: PORT });

/** 名前で指定した認証情報を、ファイルから読む。 */
function readCredential(name: string): string {
  return readFileSync(`/credentials/${name}`, "utf8");
}
