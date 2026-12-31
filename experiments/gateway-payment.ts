// ゲートウェイ型で、エージェント役に送金を依頼させ、本人役に承認させる。
import type { PaymentRequest } from "@agent-approval-patterns/contracts/payment";
import { commandAgent, commandApprover } from "./actors.ts";

/**
 * エージェント役に、ゲートウェイへ送金を依頼させる。
 * エージェント → ゲートウェイ：POST /payments（approvalId があれば Approval-Id を付ける）
 *
 * @param approvalId - 本人の承認 ID。null なら付けない
 * @returns ゲートウェイのステータス
 */
export async function sendPaymentViaGateway(
  payment: PaymentRequest,
  approvalId: string | null,
  target: "gateway" | "misconfigured-gateway" = "gateway",
): Promise<number> {
  const reply = await commandAgent({
    target,
    method: "POST",
    path: "/payments",
    body: payment,
    credential: "agent-api-key",
    approvalId,
  });
  return reply.status;
}

/**
 * 送金の承認を依頼する。この時点では、本人はまだ判断していない。
 * エージェント → ゲートウェイ：POST /payments（Approval-Id なし）
 *
 * @returns 承認 ID
 * @throws 承認の依頼が受け付けられない場合
 */
export async function requestApproval(
  payment: PaymentRequest,
): Promise<string> {
  const reply = await commandAgent({
    target: "gateway",
    method: "POST",
    path: "/payments",
    body: payment,
    credential: "agent-api-key",
    approvalId: null,
  });
  if (reply.status !== 202) {
    throw new Error(
      `承認の依頼は202の想定だが、${reply.status} だった（${reply.body}）`,
    );
  }
  return JSON.parse(reply.body).approvalId;
}

/**
 * requestApproval で承認を依頼し、commandApprover で本人役に承認させる。
 *
 * @returns 承認済みの承認 ID
 * @throws 承認の依頼か、本人役の承認に失敗した場合
 */
export async function obtainApproval(payment: PaymentRequest): Promise<string> {
  const approvalId = await requestApproval(payment);
  await commandApprover({ approvalId, decision: "approve" });
  return approvalId;
}
