import {
  type AgentReply,
  agentCommandSchema,
} from "@agent-approval-patterns/contracts/actor-commands";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { sendAgentRequest } from "./agent-request.ts";

const PORT = 5000;

const routes = new Hono();

routes.get("/health", (c) => c.json({ status: "ok" }));

routes.post("/commands", async (c) => {
  const command = agentCommandSchema.parse(await c.req.json());
  const reply: AgentReply = await sendAgentRequest(command);
  return c.json(reply);
});

serve({ fetch: routes.fetch, port: PORT });
