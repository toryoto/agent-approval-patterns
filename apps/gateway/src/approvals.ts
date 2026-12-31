// 承認の依頼、本人の判断、使用済みを SQLite に保存する。
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";

export type RequestFields = Record<string, unknown>;

export interface ApprovalRequest {
  operationName: string;
  /** 本人に表示する項目 */
  shownFields: RequestFields;
  /** 承認後の変更を認めない項目 */
  boundFields: RequestFields;
  expiresInSeconds: number;
}

export interface PendingApproval {
  operationName: string;
  shownFields: RequestFields;
}

/** 承認の状態を管理する。期限は、承認の依頼を作った時点から数える。 */
export class Approvals {
  readonly #database: DatabaseSync;

  /** DBファイルがなければ作る。 */
  constructor(databasePath: string) {
    this.#database = new DatabaseSync(databasePath);
    this.#database.exec(`
      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        operation_name TEXT NOT NULL,
        shown_fields TEXT NOT NULL,
        bound_fields TEXT NOT NULL,
        expires_at_ms INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'approved', 'rejected', 'used'))
      ) STRICT;
    `);
  }

  /**
   * 本人の判断を待つ承認を作る。
   *
   * @returns 承認 ID
   */
  createPending(request: ApprovalRequest): string {
    const id = randomUUID();
    this.#database
      .prepare(
        `INSERT INTO approvals (id, operation_name, shown_fields, bound_fields, expires_at_ms)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        request.operationName,
        JSON.stringify(request.shownFields),
        JSON.stringify(request.boundFields),
        Date.now() + request.expiresInSeconds * 1000,
      );
    return id;
  }

  /**
   * 本人の判断を待つ承認を探す。
   *
   * @returns 承認の内容。ID がないか、判断済みか、期限切れなら undefined
   */
  findPending(id: string): PendingApproval | undefined {
    const row = this.#database
      .prepare(
        `SELECT operation_name, shown_fields FROM approvals
         WHERE id = ? AND status = 'pending' AND expires_at_ms > ?`,
      )
      .get(id, Date.now());
    return (
      row && {
        operationName: String(row.operation_name),
        shownFields: JSON.parse(String(row.shown_fields)),
      }
    );
  }

  /**
   * 本人の判断を記録する。
   *
   * @returns 記録できれば true。判断待ちでないか、期限切れなら false
   */
  recordDecision(id: string, decision: "approved" | "rejected"): boolean {
    const { changes } = this.#database
      .prepare(
        `UPDATE approvals SET status = ?
         WHERE id = ? AND status = 'pending' AND expires_at_ms > ?`,
      )
      .run(decision, id, Date.now());
    return changes === 1;
  }

  /**
   * 承認を使用済みにする。
   *
   * @param operationName - 実行する操作の名前（例：payments.create）
   * @param boundFields - 承認内容と照合する項目
   * @returns 操作を実行してよければ true。承認内容との違い、未承認、使用済み、期限切れなら false
   */
  consume(
    id: string,
    operationName: string,
    boundFields: RequestFields,
  ): boolean {
    const row = this.#database
      .prepare(
        "SELECT bound_fields FROM approvals WHERE id = ? AND operation_name = ?",
      )
      .get(id, operationName);
    if (
      !row ||
      !isDeepStrictEqual(JSON.parse(String(row.bound_fields)), boundFields)
    ) {
      return false;
    }

    // 同時に届いた依頼の片方だけを通すため、状態の確認と更新を1つの文で行う。
    const { changes } = this.#database
      .prepare(
        `UPDATE approvals SET status = 'used'
         WHERE id = ? AND status = 'approved' AND expires_at_ms > ?`,
      )
      .run(id, Date.now());
    return changes === 1;
  }
}
