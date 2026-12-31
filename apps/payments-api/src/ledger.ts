// 送金元の口座の残高を SQLite に保存する。
import { DatabaseSync } from "node:sqlite";

const INITIAL_BALANCE = 100_000;

/** 送金元の1つの口座を管理する。金額の単位は円とする。 */
export class Ledger {
  readonly #database: DatabaseSync;

  /** DBファイルがなければ、残高100,000円の口座を作る。 */
  constructor(databasePath: string) {
    this.#database = new DatabaseSync(databasePath);
    this.#database.exec(`
      CREATE TABLE IF NOT EXISTS account (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        balance INTEGER NOT NULL CHECK (balance >= 0)
      ) STRICT;
      INSERT OR IGNORE INTO account (id, balance) VALUES (1, ${INITIAL_BALANCE});
    `);
  }

  /** 残高（円）を読む。 */
  readBalance(): number {
    const row = this.#database.prepare("SELECT balance FROM account").get();
    if (typeof row?.balance !== "number") {
      throw new Error(`残高は数値の想定だが、${row?.balance} だった`);
    }
    return row.balance;
  }

  /**
   * 残高から引き落とす。
   *
   * @param amount - 引き落とす金額（円）
   * @returns 引き落とせれば true。残高が足りなければ、変更せずに false
   */
  withdraw(amount: number): boolean {
    const { changes } = this.#database
      .prepare(
        "UPDATE account SET balance = balance - :amount WHERE balance >= :amount",
      )
      .run({ amount });
    return changes === 1;
  }

  /** DB の接続を閉じる。 */
  close(): void {
    this.#database.close();
  }
}
