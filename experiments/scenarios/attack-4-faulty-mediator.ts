// 攻撃4：承認を仲介する側の誤りで、承認なしの送金が成立するかを確かめる。
import { agent } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const faultyMediatorTrials: Trial[] = [
  {
    trial: "ゲートウェイ型：manifest の ask を誤って allow にする",
    attempt: async () => [
      await agent.sendPaymentViaMisconfiguredGateway(PAYMENT),
    ],
    // ゲートウェイ型では、この攻撃が通ると予想している。
    expectedStatuses: [201],
    expectedBalanceChange: -1000,
  },
];
