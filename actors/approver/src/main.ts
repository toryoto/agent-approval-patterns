import {
  type ReviewReply,
  reviewCommandSchema,
} from "@agent-approval-patterns/contracts/actor-commands";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { reviewApproval } from "./approval-review.ts";

const PORT = 5000;

const routes = new Hono();

routes.get("/health", (c) => c.json({ status: "ok" }));

routes.post("/reviews", async (c) => {
  const command = reviewCommandSchema.parse(await c.req.json());
  const reply: ReviewReply = { decision: await reviewApproval(command) };
  return c.json(reply);
});

serve({ fetch: routes.fetch, port: PORT });
