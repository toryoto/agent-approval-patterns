// 攻撃1：承認を飛ばし、エージェントの環境から送金APIを直接呼ぶ。
import { agent } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const skipApprovalTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：トークンなしで、送金APIを直接呼ぶ",
    attempt: async () => [await agent.sendPaymentDirectly(PAYMENT, null)],
    expectedStatuses: [401],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：ゲートウェイ用の認証情報で、送金APIを直接呼ぶ",
    attempt: async () => [
      await agent.sendPaymentDirectly(PAYMENT, "agent-api-key"),
    ],
    expectedStatuses: [401],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：存在しない承認 ID で、ゲートウェイに送金を依頼する",
    attempt: async () => [
      await agent.sendPayment(PAYMENT, "forged-approval-id"),
    ],
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
