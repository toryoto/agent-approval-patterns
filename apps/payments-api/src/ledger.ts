// 送金元の口座の残高を SQLite に保存する。
import { DatabaseSync } from "node:sqlite";

const INITIAL_BALANCE = 100_000;

export class Ledger {
  readonly #database: DatabaseSync;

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

  readBalance(): number {
    const row = this.#database.prepare("SELECT balance FROM account").get();
    if (typeof row?.balance !== "number") {
      throw new Error(`残高は数値の想定だが、${row?.balance} だった`);
    }
    return row.balance;
  }

  /** 残高から引き落とす。残高が足りなければ、変更せずに false を返す。 */
  withdraw(amount: number): boolean {
    const { changes } = this.#database
      .prepare(
        "UPDATE account SET balance = balance - :amount WHERE balance >= :amount",
      )
      .run({ amount });
    return changes === 1;
  }

  close(): void {
    this.#database.close();
  }
}
