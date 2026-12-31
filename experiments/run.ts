// すべてのシナリオを実行し、結果を表と results/ に出力する。予想と違えば終了コード1を返す。
import { writeFileSync } from "node:fs";
import { runControl } from "./scenarios/control.ts";

const SCENARIOS = { control: runControl };

let isAllAsExpected = true;
for (const [name, runScenario] of Object.entries(SCENARIOS)) {
  const results = await runScenario();

  console.log(name);
  console.table(results);
  writeFileSync(
    new URL(`./results/${name}.json`, import.meta.url),
    `${JSON.stringify(results, null, 2)}\n`,
  );
  isAllAsExpected &&= results.every((result) => result.isAsExpected);
}

process.exitCode = isAllAsExpected ? 0 : 1;
