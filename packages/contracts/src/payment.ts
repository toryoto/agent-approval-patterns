// 送金リクエストの型とスキーマ。項目名は RFC 9396 の payment_initiation の例に合わせる。
import { z } from "zod";

/** 送金リクエスト。金額は1以上の整数の文字列で、通貨は円だけを受け付ける。 */
export const paymentRequestSchema = z.strictObject({
  creditorName: z.string().min(1),
  creditorAccount: z.strictObject({ id: z.string().min(1) }),
  instructedAmount: z.strictObject({
    currency: z.literal("JPY"),
    // 数値に変換しても誤差が出ないように、12桁までに限る。
    amount: z.string().regex(/^[1-9][0-9]{0,11}$/),
  }),
});

export type PaymentRequest = z.infer<typeof paymentRequestSchema>;
