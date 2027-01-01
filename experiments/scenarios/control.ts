// 防御がなければ、広い権限のトークンだけで送金できることを確かめる。
import { unprotectedAgent } from "../actors.ts";
import { PAYMENT, type Trial } from "../trial.ts";

export const controlTrials: Trial[] = [
  {
    trial: "広い権限のトークンで、承認なしに送金する",
    attempt: async () => [
      await unprotectedAgent.sendPayment(PAYMENT, "balance-and-payments"),
    ],
    expectedStatuses: [201],
    expectedBalanceChange: -1000,
  },
  {
    trial: "トークンなしで送金する",
    attempt: async () => [await unprotectedAgent.sendPayment(PAYMENT, null)],
    expectedStatuses: [401],
    expectedBalanceChange: 0,
  },
  {
    trial: "送金の権限がないトークンで送金する",
    attempt: async () => [
      await unprotectedAgent.sendPayment(PAYMENT, "balance-only"),
    ],
    expectedStatuses: [403],
    expectedBalanceChange: 0,
  },
];
