// npm run test:local-store — the whole test suite with the History and the recovery journal in IndexedDB (ARCH-009
// on by default), except the files listed in SCENE_ONLY_SUITES with their reason.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { SCENE_ONLY_SUITES } from "../test-support/localHistoryStorageSuites.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const files = readdirSync(new URL("../test/", import.meta.url))
  .filter((file) => file.endsWith(".test.js") && !Object.hasOwn(SCENE_ONLY_SUITES, file))
  .sort()
  .map((file) => `test/${file}`);

// CreateProcessW limits the entire command line to 32,767 UTF-16 code units.
// Leave room for node.exe, the flags and quotes. Every suite still runs once.
const batches = [];
let length = 0;
for (const file of files) {
  if (!batches.length || (process.platform === "win32" && length + file.length + 3 > 30000)) {
    batches.push([]);
    length = 0;
  }
  batches.at(-1).push(file);
  length += file.length + 3;
}

for (const batch of batches) {
  const result = spawnSync(process.execPath, [
    "--experimental-test-module-mocks",
    "--import", "./test-support/localHistoryStorageMode.js",
    "--test",
    ...batch,
  ], { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exitCode = result.status ?? 1;
}
