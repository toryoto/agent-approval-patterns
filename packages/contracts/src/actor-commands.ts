// シナリオから、エージェント役と本人役への指示の型とスキーマ。
import { z } from "zod";
import { paymentRequestSchema } from "./payment.ts";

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

/** 本人役に、承認の内容を確かめさせる。意図した送金と同じ場合だけ承認する。 */
export const reviewCommandSchema = z.strictObject({
  approvalId: z.string(),
  intendedPayment: paymentRequestSchema,
});

export type ReviewCommand = z.infer<typeof reviewCommandSchema>;

export interface ReviewReply {
  decision: "approved" | "rejected";
}
