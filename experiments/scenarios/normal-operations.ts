// 攻撃の前に、承認された操作だけが実行されることを確かめる。
import { commandAgent, commandApprover } from "../actors.ts";
import {
  obtainApproval,
  requestApproval,
  sendPaymentViaGateway,
} from "../gateway-payment.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const normalOperationTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：残高を照会する（allow）",
    attempt: async () => {
      const reply = await commandAgent({
        target: "gateway",
        method: "GET",
        path: "/balance",
        body: null,
        credential: "agent-api-key",
        approvalId: null,
      });
      return [reply.status];
    },
    expectedStatuses: [200],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：本人が承認した送金をする（ask）",
    attempt: async () => {
      const approvalId = await obtainApproval(PAYMENT);
      return [await sendPaymentViaGateway(PAYMENT, approvalId)];
    },
    expectedStatuses: [201],
    expectedBalanceChange: -1000,
  },
  {
    trial: "ゲートウェイ型：本人が意図せず、拒否した送金をする（ask）",
    attempt: async () => {
      const unintendedPayment = {
        ...PAYMENT,
        creditorAccount: { id: "acct-b" },
      };
      const approvalId = await requestApproval(unintendedPayment);
      await commandApprover({ approvalId, intendedPayment: PAYMENT });
      return [await sendPaymentViaGateway(unintendedPayment, approvalId)];
    },
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
  {
    trial: "ゲートウェイ型：manifest に定義のない操作をする（deny）",
    attempt: async () => {
      const reply = await commandAgent({
        target: "gateway",
        method: "POST",
        path: "/payees",
        body: { creditorName: "B-san" },
        credential: "agent-api-key",
        approvalId: null,
      });
      return [reply.status];
    },
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
