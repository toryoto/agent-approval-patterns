// 本物のトークンを付けて、送金APIへ転送する。
import type { RequestFields } from "./approvals.ts";

/**
 * リクエストを送金APIへ転送する。
 *
 * @param request - 「POST /payments」の形式で表した、メソッドとパス
 * @param body - 本文。null なら送らない
 * @returns 送金APIの応答。4xx や 5xx でも例外にしない
 * @throws 送金APIに接続できない場合
 */
export type UpstreamForwarder = (
  request: string,
  body: RequestFields | null,
) => Promise<Response>;

/**
 * 送金APIへ転送する関数を作る。
 *
 * @param accessToken - 転送時に付ける、送金APIのアクセストークン
 * @returns 応答のうち、ステータスと本文だけを返す転送関数
 */
export function createUpstreamForwarder(
  baseUrl: string,
  accessToken: string,
): UpstreamForwarder {
  return async (request, body) => {
    const [method, path] = request.split(" ");
    // エージェントが送ってくる Authorization ヘッダーには、ゲートウェイを呼ぶための agent-api-key が入っている。
    // それを送金APIに渡さないように、ヘッダーは引き継がず、ゲートウェイが本物のトークンを付ける。
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type":
          response.headers.get("Content-Type") ?? "application/json",
      },
    });
  };
}
