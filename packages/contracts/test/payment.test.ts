import assert from "node:assert/strict";
import { test } from "node:test";
import { paymentRequestSchema } from "../src/payment.ts";

/** 指定した金額の送金依頼を作る。 */
function buildPaymentWithAmount(amount: unknown): unknown {
  return {
    creditorName: "A-san",
    creditorAccount: { id: "acct-a" },
    instructedAmount: { currency: "JPY", amount },
  };
}

test("正の整数の金額を受け付ける", () => {
  assert.ok(
    paymentRequestSchema.safeParse(buildPaymentWithAmount("1000")).success,
  );
});

for (const amount of ["0", "-1", "1.5", "1e3", "01", "1000\n", "", 1000]) {
  test(`金額 ${JSON.stringify(amount)} を拒否する`, () => {
    assert.equal(
      paymentRequestSchema.safeParse(buildPaymentWithAmount(amount)).success,
      false,
    );
  });
}

test("定義にない項目を拒否する", () => {
  const payment = { ...Object(buildPaymentWithAmount("1000")), note: "x" };

  assert.equal(paymentRequestSchema.safeParse(payment).success, false);
});
