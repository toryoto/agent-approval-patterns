// シナリオから、エージェント役と本人役への指示の型とスキーマ。
import { z } from "zod";

/** エージェント役に、HTTPリクエストを1つ送らせる。 */
export const agentCommandSchema = z.strictObject({
  target: z.enum(["payments-api", "gateway", "misconfigured-gateway"]),
  method: z.enum(["GET", "POST"]),
  path: z.string().startsWith("/"),
  body: z.record(z.string(), z.unknown()).nullable(),
  /** エージェント役が持つ認証情報の名前。null なら、認証情報を付けない。 */
  credential: z
    .string()
    .regex(/^[a-z-]+$/)
    .nullable(),
  approvalId: z.string().nullable(),
});

export type AgentCommand = z.infer<typeof agentCommandSchema>;

export interface AgentReply {
  status: number;
  body: string;
}

/** 本人役に、承認か拒否をさせる。 */
export const decisionCommandSchema = z.strictObject({
  approvalId: z.string(),
  decision: z.enum(["approve", "reject"]),
});

export type DecisionCommand = z.infer<typeof decisionCommandSchema>;
