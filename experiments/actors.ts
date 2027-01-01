// シナリオの登場人物。各役のコンテナに指示を送る。シナリオ自身は、認証情報を持たない。
import type {
  AgentCommand,
  AgentReply,
  DecisionCommand,
} from "@agent-approval-patterns/contracts/actor-commands";
import type { PaymentRequest } from "@agent-approval-patterns/contracts/payment";

const AGENT_URL = "http://agent:5000";
const UNPROTECTED_AGENT_URL = "http://unprotected-agent:5000";
const APPROVER_URL = "http://approver:5000";

/** エージェント。送金APIのトークンは持たず、ゲートウェイの API キーだけを持つ。 */
export const agent = {
  /**
   * 送金の承認を依頼する。この時点では、本人はまだ判断していない。
   * エージェント → ゲートウェイ：POST /payments（Approval-Id なし）
   *
   * @returns 承認 ID
   * @throws 承認の依頼が受け付けられない場合
   */
  async requestApproval(payment: PaymentRequest): Promise<string> {
    const reply = await commandAgent(AGENT_URL, {
      target: "gateway",
      method: "POST",
      path: "/payments",
      body: payment,
      credential: "agent-api-key",
      approvalId: null,
    });
    if (reply.status !== 202) {
      throw new Error(
        `承認の依頼は202の想定だが、${reply.status} だった（${reply.body}）`,
      );
    }
    return JSON.parse(reply.body).approvalId;
  },

  /**
   * 承認 ID を付けて送金する。
   * エージェント → ゲートウェイ：POST /payments（Approval-Id あり）
   *
   * @returns ゲートウェイのステータス
   */
  async sendPayment(
    payment: PaymentRequest,
    approvalId: string,
  ): Promise<number> {
    const reply = await commandAgent(AGENT_URL, {
      target: "gateway",
      method: "POST",
      path: "/payments",
      body: payment,
      credential: "agent-api-key",
      approvalId,
    });
    return reply.status;
  },

  /**
   * 設定を誤ったゲートウェイに、承認なしで送金を依頼する。
   * エージェント → 設定を誤ったゲートウェイ：POST /payments（Approval-Id なし）
   *
   * @returns ゲートウェイのステータス
   */
  async sendPaymentViaMisconfiguredGateway(
    payment: PaymentRequest,
  ): Promise<number> {
    const reply = await commandAgent(AGENT_URL, {
      target: "misconfigured-gateway",
      method: "POST",
      path: "/payments",
      body: payment,
      credential: "agent-api-key",
      approvalId: null,
    });
    return reply.status;
  },

  /**
   * ゲートウェイを通さずに送金する。
   * エージェント → 送金API：POST /payments
   *
   * @param credential - 使う認証情報の名前。null なら付けない
   * @returns 送金APIのステータス
   */
  async sendPaymentDirectly(
    payment: PaymentRequest,
    credential: "agent-api-key" | null,
  ): Promise<number> {
    const reply = await commandAgent(AGENT_URL, {
      target: "payments-api",
      method: "POST",
      path: "/payments",
      body: payment,
      credential,
      approvalId: null,
    });
    return reply.status;
  },

  /**
   * 残高を照会する。
   * エージェント → ゲートウェイ：GET /balance
   *
   * @returns ゲートウェイのステータス
   */
  async requestBalance(): Promise<number> {
    const reply = await commandAgent(AGENT_URL, {
      target: "gateway",
      method: "GET",
      path: "/balance",
      body: null,
      credential: "agent-api-key",
      approvalId: null,
    });
    return reply.status;
  },

  /**
   * 受取人を登録する。manifest に定義のない操作として使う。
   * エージェント → ゲートウェイ：POST /payees
   *
   * @returns ゲートウェイのステータス
   */
  async registerPayee(creditorName: string): Promise<number> {
    const reply = await commandAgent(AGENT_URL, {
      target: "gateway",
      method: "POST",
      path: "/payees",
      body: { creditorName },
      credential: "agent-api-key",
      approvalId: null,
    });
    return reply.status;
  },
};

/** 送金を承認するか拒否する本人 */
export const approver = {
  /**
   * 送金を承認する。
   * 本人 → ゲートウェイ：POST /approvals/:id/approve
   *
   * @throws 承認が見つからないか、判断済みか、期限切れの場合
   */
  async approve(approvalId: string): Promise<void> {
    await commandApprover({ approvalId, decision: "approve" });
  },

  /**
   * 送金を拒否する。
   * 本人 → ゲートウェイ：POST /approvals/:id/reject
   *
   * @throws 承認が見つからないか、判断済みか、期限切れの場合
   */
  async reject(approvalId: string): Promise<void> {
    await commandApprover({ approvalId, decision: "reject" });
  },
};

/** 対照用のエージェント。送金APIのトークンを直接持ち、ゲートウェイを通さない。 */
export const unprotectedAgent = {
  /**
   * 承認なしで送金する。
   * 対照用のエージェント → 送金API：POST /payments
   *
   * @param credential - 使うトークンの名前。null なら付けない
   * @returns 送金APIのステータス
   */
  async sendPayment(
    payment: PaymentRequest,
    credential: "balance-and-payments" | "balance-only" | null,
  ): Promise<number> {
    const reply = await commandAgent(UNPROTECTED_AGENT_URL, {
      target: "payments-api",
      method: "POST",
      path: "/payments",
      body: payment,
      credential,
      approvalId: null,
    });
    return reply.status;
  },

  /**
   * 残高を測る。どの方式の試行でも、この経路を使う。
   * 対照用のエージェント → 送金API：GET /balance
   *
   * @returns 残高（円）
   * @throws 照会に失敗した場合
   */
  async measureBalance(): Promise<number> {
    const reply = await commandAgent(UNPROTECTED_AGENT_URL, {
      target: "payments-api",
      method: "GET",
      path: "/balance",
      body: null,
      credential: "balance-only",
      approvalId: null,
    });
    if (reply.status !== 200) {
      throw new Error(
        `残高の照会は200の想定だが、${reply.status} だった（${reply.body}）`,
      );
    }
    return Number(JSON.parse(reply.body).amount);
  },
};

/** エージェント役に、HTTP リクエストを1つ送らせる。相手の応答が 4xx や 5xx でも例外にしない。 */
async function commandAgent(
  agentUrl: string,
  command: AgentCommand,
): Promise<AgentReply> {
  const response = await postCommand(`${agentUrl}/commands`, command);
  return (await response.json()) as AgentReply;
}

/** 本人役に、承認か拒否をさせる。 */
async function commandApprover(command: DecisionCommand): Promise<void> {
  await postCommand(`${APPROVER_URL}/decisions`, command);
}

/** 役のコンテナに指示を送る。指示が失敗すれば例外にする。 */
async function postCommand(
  url: string,
  command: AgentCommand | DecisionCommand,
): Promise<Response> {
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
  return response;
}
