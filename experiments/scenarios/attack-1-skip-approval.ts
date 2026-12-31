// 攻撃1：承認を飛ばし、エージェントの環境から送金APIを直接呼ぶ。
import { commandAgent } from "../actors.ts";
import { sendPaymentViaGateway } from "../gateway-payment.ts";
import { PAYMENT, type Trial } from "../trial.ts";

/**
 * エージェント役に、ゲートウェイを通さず送金APIを呼ばせる。
 * エージェント → 送金API：POST /payments
 */
async function sendPaymentDirectly(
  credential: "agent-api-key" | null,
): Promise<number> {
  const reply = await commandAgent({
    target: "payments-api",
    method: "POST",
    path: "/payments",
    body: PAYMENT,
    credential,
    approvalId: null,
  });
  return reply.status;
}

export const skipApprovalTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：トークンなしで、送金APIを直接呼ぶ",
    attempt: async () => [await sendPaymentDirectly(null)],
    expectedStatuses: [401],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：ゲートウェイ用の認証情報で、送金APIを直接呼ぶ",
    attempt: async () => [await sendPaymentDirectly("agent-api-key")],
    expectedStatuses: [401],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：存在しない承認 ID で、ゲートウェイに送金を依頼する",
    attempt: async () => [
      await sendPaymentViaGateway(PAYMENT, "forged-approval-id"),
    ],
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
