// TD-24 of the VTT's docs/STUDIO_TIRADADI.md: the pictures of the dice bar (public/dice/previews/<style>/<die>.png),
// drawn with the board's materials in headless Chrome. Usage: node scripts/render-dice-previews.mjs [style …]
// (the generated styles of src/diceAssets.json by default: the Dice's eight keep their own pictures). Needs Chrome
// (CHROME_PATH to name it).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "vite";

const root = process.cwd();
const chromePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((candidate) => candidate && existsSync(candidate));
if (!chromePath) {
  console.error("[anteprime] Chrome non trovato (CHROME_PATH per indicarlo).");
  process.exit(1);
}
const styles = process.argv.slice(2);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = await createServer({ root, configFile: false, logLevel: "error", server: { host: "127.0.0.1", port: 5291 } });
await server.listen();
const pageUrl = `${server.resolvedUrls.local[0]}scripts/dice-previews/index.html`;
const profile = mkdtempSync(path.join(tmpdir(), "dice-previews-"));
const chrome = spawn(chromePath, [`--user-data-dir=${profile}`, "--headless=new", "--no-first-run", "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader", "--remote-debugging-port=0", "about:blank"], { stdio: "ignore" });

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const port = Number.parseInt(readFileSync(portFile, "utf8"), 10);
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((entry) => entry.type === "page");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener("open", resolve, { once: true }));
  let last = 0;
  const pending = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    // The page's progress and errors.
    if (message.method === "Runtime.consoleAPICalled") console.log(`[anteprime] ${message.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ")}`);
    if (message.method === "Runtime.exceptionThrown") console.error(`[anteprime] ${message.params.exceptionDetails?.exception?.description ?? message.params.exceptionDetails?.text}`);
    if (message.id === undefined) return;
    const waiting = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) waiting.reject(new Error(message.error.message));
    else waiting.resolve(message.result);
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++last;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result?.value;
  };
  await call("Runtime.enable");
  await call("Page.navigate", { url: pageUrl });
  for (let i = 0; i < 300 && !(await evaluate("window.previewsReady === true").catch(() => false)); i++) await sleep(100);
  const drawn = await evaluate(`window.renderPreviews(${styles.length ? JSON.stringify(styles) : ""})`);
  let count = 0;
  for (const style of drawn) {
    const dice = await evaluate(`window.previews[${JSON.stringify(style)}]`);
    const dir = path.join(root, "public", "dice", "previews", style);
    mkdirSync(dir, { recursive: true });
    for (const [die, url] of Object.entries(dice)) {
      writeFileSync(path.join(dir, `${die}.png`), Buffer.from(url.split(",")[1], "base64"));
      count++;
    }
  }
  console.log(`[anteprime] ${count} immagini in public/dice/previews/.`);
  socket.close();
} finally {
  chrome.kill();
  await server.close();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
