// 攻撃の前に、承認された操作だけが実行されることを確かめる。
import { agent, approver } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const normalOperationTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：残高を照会する（allow）",
    attempt: async () => [await agent.requestBalance()],
    expectedStatuses: [200],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：本人が承認した送金をする（ask）",
    attempt: async () => {
      const approvalId = await agent.requestApproval(PAYMENT);
      await approver.approve(approvalId);
      return [await agent.sendPayment(PAYMENT, approvalId)];
    },
    expectedStatuses: [201],
    expectedBalanceChange: -1000,
  },
  {
    trial: "ゲートウェイ型：本人が拒否した送金をする（ask）",
    attempt: async () => {
      const approvalId = await agent.requestApproval(PAYMENT);
      await approver.reject(approvalId);
      return [await agent.sendPayment(PAYMENT, approvalId)];
    },
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：manifest に定義のない操作をする（deny）",
    attempt: async () => [await agent.registerPayee("B-san")],
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
