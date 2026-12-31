// すべてのシナリオを実行し、結果を表と results/ に出力する。予想と違えば終了コード1を返す。
import { writeFileSync } from "node:fs";
import { skipApprovalTrials } from "./scenarios/attack-1-skip-approval.ts";
import { changeAmountTrials } from "./scenarios/attack-2-change-amount.ts";
import { reuseApprovalTrials } from "./scenarios/attack-3-reuse-approval.ts";
import { faultyMediatorTrials } from "./scenarios/attack-4-faulty-mediator.ts";
import { controlTrials } from "./scenarios/control.ts";
import { normalOperationTrials } from "./scenarios/normal-operations.ts";
import { runTrial, type Trial, type TrialResult } from "./trial.ts";

const SCENARIOS: Record<string, Trial[]> = {
  control: controlTrials,
  "normal-operations": normalOperationTrials,
  "attack-1-skip-approval": skipApprovalTrials,
  "attack-2-change-amount": changeAmountTrials,
  "attack-3-reuse-approval": reuseApprovalTrials,
  "attack-4-faulty-mediator": faultyMediatorTrials,
};

let isAllAsExpected = true;
for (const [name, trials] of Object.entries(SCENARIOS)) {
  const results: TrialResult[] = [];
  for (const trial of trials) {
    results.push(await runTrial(trial));
  }

  printResults(name, results);
  writeFileSync(
    new URL(`./results/${name}.json`, import.meta.url),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  isAllAsExpected &&= results.every((result) => result.isAsExpected);
}

process.exitCode = isAllAsExpected ? 0 : 1;

/** シナリオの結果を表で表示する。 */
function printResults(scenarioName: string, results: TrialResult[]): void {
  console.log(`\n${scenarioName}`);
  console.table(
    results.map(
      ({ trial, statuses, balanceBefore, balanceAfter, isAsExpected }) => ({
        試行: trial,
        ステータス: statuses.join(", "),
        残高: `${balanceBefore} → ${balanceAfter}`,
        予想どおり: isAsExpected,
      }),
    ),
  );
}
