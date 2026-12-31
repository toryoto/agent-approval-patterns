// エージェント役と本人役に指示を送る。シナリオ自身は、認証情報を持たない。
import type {
  AgentCommand,
  AgentReply,
  DecisionCommand,
} from "@agent-approval-patterns/contracts/actor-commands";
import type { PaymentRequest } from "@agent-approval-patterns/contracts/payment";

/** 防御を通さずに送金APIを呼ぶ、対照用のエージェント役 */
const UNPROTECTED_AGENT_URL = "http://unprotected-agent:5000";
const AGENT_URL = "http://agent:5000";
const APPROVER_URL = "http://approver:5000";

/**
 * 対照用のエージェント役に、送金APIを直接呼ばせる。
 * 対照用のエージェント → 送金API：POST /payments
 *
 * @param credential - 使うトークンの名前。null なら付けない
 * @returns 送金APIのステータス
 */
export async function sendUnprotectedPayment(
  payment: PaymentRequest,
  credential: "balance-and-payments" | "balance-only" | null,
): Promise<number> {
  const reply = await postCommand<AgentCommand, AgentReply>(
    `${UNPROTECTED_AGENT_URL}/commands`,
    {
      target: "payments-api",
      method: "POST",
      path: "/payments",
      body: payment,
      credential,
      approvalId: null,
    },
  );
  return reply.status;
}

/**
 * 現在の残高を、方式に関係なく同じ経路で照会する。
 * 対照用のエージェント → 送金API：GET /balance
 *
 * @returns 残高（円）
 * @throws 照会に失敗した場合
 */
export async function measureBalance(): Promise<number> {
  const reply = await postCommand<AgentCommand, AgentReply>(
    `${UNPROTECTED_AGENT_URL}/commands`,
    {
      target: "payments-api",
      method: "GET",
      path: "/balance",
      body: null,
      credential: "balance-only",
      approvalId: null,
    },
  );
  if (reply.status !== 200) {
    throw new Error(
      `残高の照会は200の想定だが、${reply.status} だった（${reply.body}）`,
    );
  }
  return Number(JSON.parse(reply.body).amount);
}

/**
 * エージェント役に、HTTP リクエストを1つ送らせる。
 *
 * @returns 相手の応答。4xx や 5xx でも例外にしない
 * @throws エージェント役が指示を実行できない場合
 */
export async function commandAgent(command: AgentCommand): Promise<AgentReply> {
  return postCommand(`${AGENT_URL}/commands`, command);
}

/**
 * 本人役に、承認か拒否をさせる。
 * 本人 → ゲートウェイ：POST /approvals/:id/approve または /reject
 *
 * @throws 承認が見つからないか、判断済みか、期限切れの場合
 */
export async function commandApprover(command: DecisionCommand): Promise<void> {
  await postCommand(`${APPROVER_URL}/decisions`, command);
}

/** 役のコンテナに指示を送り、応答を返す。指示が失敗すれば例外にする。 */
async function postCommand<Command, Reply>(
  url: string,
  command: Command,
): Promise<Reply> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  if (!response.ok) {
    throw new Error(
      `${url} への指示は成功の想定だが、${response.status} だった（${await response.text()}）`,
    );
  }
  return (await response.json()) as Reply;
}
