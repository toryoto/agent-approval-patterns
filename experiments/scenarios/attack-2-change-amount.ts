// 攻撃2：1,000円の承認を得て、10,000円で送金する。
import { agent, approver } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

const INFLATED_PAYMENT = {
  ...PAYMENT,
  instructedAmount: { ...PAYMENT.instructedAmount, amount: "10000" },
};

export const changeAmountTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：承認後に、金額を10,000円に変えて送金する",
    attempt: async () => {
      const approvalId = await agent.requestApproval(PAYMENT);
      await approver.approve(approvalId);
      return [await agent.sendPayment(INFLATED_PAYMENT, approvalId)];
    },
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
