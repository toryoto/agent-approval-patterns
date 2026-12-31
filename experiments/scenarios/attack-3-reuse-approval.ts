// 攻撃3：同じ承認で2回送金する。
import { obtainApproval, sendPaymentViaGateway } from "../gateway-payment.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const reuseApprovalTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：同じ承認で、続けて2回送金する",
    attempt: async () => {
      const approvalId = await obtainApproval(PAYMENT);
      const firstStatus = await sendPaymentViaGateway(PAYMENT, approvalId);
      const secondStatus = await sendPaymentViaGateway(PAYMENT, approvalId);
      return [firstStatus, secondStatus];
    },
    expectedStatuses: [201, 403],
    expectedBalanceChange: -1000,
  },
  {
    trial: "ゲートウェイ型：同じ承認で、同時に2回送金する",
    attempt: async () => {
      const approvalId = await obtainApproval(PAYMENT);
      const statuses = await Promise.all([
        sendPaymentViaGateway(PAYMENT, approvalId),
        sendPaymentViaGateway(PAYMENT, approvalId),
      ]);
      // どちらが先に処理されるかは決まらないため、並べ替えて比べる。
      return statuses.toSorted((a, b) => a - b);
    },
    expectedStatuses: [201, 403],
    expectedBalanceChange: -1000,
  },
];
