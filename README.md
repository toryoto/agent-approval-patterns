# agent-approval-patterns

AIエージェントの送金を題材に、本人の承認を強制する2つの方式を比べる実験です。

## 比べる方式

| 方式 | 承認を強制する場所 | エージェントが持つもの |
| --- | --- | --- |
| ゲートウェイ型 | エージェントと送金APIのあいだのゲートウェイ | ゲートウェイを呼ぶための認証情報だけ |
| トークン型 | 送金API | 承認された1回の操作だけに使えるトークン |

## 結果

ゲートウェイ型は攻撃1〜4を実行し、予想と同じ結果になりました。トークン型とトークン型＋DPoPは、実験前の予想です。

| 攻撃 | ゲートウェイ型（実測） | トークン型（予想） | トークン型＋DPoP（予想） |
| --- | --- | --- | --- |
| 1. 承認を飛ばして送金APIを呼ぶ | 止まる | 止まる | 止まる |
| 2. 承認後に金額を変える | 止まる | 止まる | 止まる |
| 3. 同じ承認を2回使う | 止まる | 止まる | 止まる |
| 4. 承認を仲介するゲートウェイやアプリに、誤りがある | 通る | 止まる | 止まる |
| 5. 未使用のトークンを別のエージェントが使う | 対象外 | 通る | 止まる |

## 構成

ゲートウェイ型では、エージェントの依頼を本人が承認すると、ゲートウェイが送金APIへ転送します。

```mermaid
sequenceDiagram
    actor U as 本人
    participant A as エージェント
    participant G as ゲートウェイ
    participant D as 承認DB
    participant P as 送金API
    participant B as 残高DB

    A->>G: 送金を依頼
    G->>D: 承認待ちで保存
    G-->>A: 承認IDを返す（承認待ち）
    U->>G: 内容を見て承認
    G->>D: 承認済みに更新
    A->>G: 承認IDを付けて再依頼
    G->>D: 照合して使用済みに更新
    G->>P: 転送
    P->>B: 残高を更新
    P-->>G: 結果を返す
    G-->>A: 送金結果を返す
```

承認DBには、依頼の内容と、承認待ち・承認済み・使用済みなどの状態を保存します。ゲートウェイは、再依頼の内容を承認DBの記録と照合してから転送します。どちらのDBもSQLiteのファイルで、それぞれゲートウェイと送金APIだけが読み書きします。

| 登場人物 | フォルダ | 持つ認証情報 |
| --- | --- | --- |
| エージェント | [actors/agent](actors/agent) | `agent-api-key`：ゲートウェイに依頼する |
| 本人 | [actors/approver](actors/approver) | `approver-api-key`：承認・拒否する。本人のログインの代わりに使う |
| ゲートウェイ | [apps/gateway](apps/gateway) | `payments-api-token`：送金APIを呼ぶ。2つのAPIキーも、照合のために持つ |
| 送金API | [apps/payments-api](apps/payments-api) | `jwks.json`：トークンの署名を検証する公開鍵 |

エージェントと本人は、[experiments](experiments) のシナリオの指示どおりに動くプログラムで、LLMは使いません。対照では、送金APIのトークンを直接持つ別のエージェント（`unprotected-agent`）を使います。

コードは、攻撃の手順を書いた [experiments/scenarios](experiments/scenarios)、承認を強制する [routes.ts](apps/gateway/src/routes.ts)、承認の状態を管理する [approvals.ts](apps/gateway/src/approvals.ts) の順に読むと、流れを追えます。

## 実験を動かす

Dockerだけを使います。鍵と残高を初期状態に戻し、すべてのシナリオを実行します。

```sh
./scripts/run-experiments.sh
```

結果は表で表示し、[experiments/results](experiments/results) に保存します。予想と違う結果があれば、終了コード1を返します。

現在は、つぎのシナリオを実装しています。

- **対照**：防御がなければ、広い権限のトークンだけで、承認なしに送金できることを確かめます。
- **ゲートウェイ型**：正常な操作と、攻撃1〜4を実行します。操作ごとの扱いは、[manifest.yaml](apps/gateway/manifest.yaml) で定めます。

## 開発する

Node.js 24とpnpm 10を使い、リント、型検査、テストを手元で実行します。整形と自動修正は `pnpm format` で行います。

```sh
pnpm install
pnpm check
pnpm typecheck
pnpm test
```

## ライセンス

[MIT](LICENSE)
