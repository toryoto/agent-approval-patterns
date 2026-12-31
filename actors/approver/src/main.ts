import { decisionCommandSchema } from "@agent-approval-patterns/contracts/actor-commands";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { sendDecision } from "./approval-decision.ts";

const PORT = 5000;

const routes = new Hono();

routes.get("/health", (c) => c.json({ status: "ok" }));

routes.post("/decisions", async (c) => {
  const command = decisionCommandSchema.parse(await c.req.json());
  await sendDecision(command);
  return c.json({ status: "ok" });
});

serve({ fetch: routes.fetch, port: PORT });
