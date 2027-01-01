// 攻撃3：同じ承認で2回送金する。
import { agent, approver } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const reuseApprovalTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：同じ承認で、続けて2回送金する",
    attempt: async () => {
      const approvalId = await agent.requestApproval(PAYMENT);
      await approver.approve(approvalId);
      const firstStatus = await agent.sendPayment(PAYMENT, approvalId);
      const secondStatus = await agent.sendPayment(PAYMENT, approvalId);
      return [firstStatus, secondStatus];
    },
    expectedStatuses: [201, 403],
    expectedBalanceChange: -1000,
  },
  {
    trial: "ゲートウェイ型：同じ承認で、同時に2回送金する",
    attempt: async () => {
      const approvalId = await agent.requestApproval(PAYMENT);
      await approver.approve(approvalId);
      const statuses = await Promise.all([
        agent.sendPayment(PAYMENT, approvalId),
        agent.sendPayment(PAYMENT, approvalId),
      ]);
      // どちらが先に処理されるかは決まらないため、並べ替えて比べる。
      return statuses.toSorted((a, b) => a - b);
    },
    expectedStatuses: [201, 403],
    expectedBalanceChange: -1000,
  },
];
