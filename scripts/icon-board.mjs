// The icon board of Take Initiative (lot IC-3 of the VTT's docs/STUDIO_ICONE.md; docs/ICONE.md, «La tavola»):
// every file of public/ drawn as the pages draw it (a mask of the text's colour) at 11, 16, 20, 22 and 48 pixels, on
// the dark and the light ground, beside the file as a picture (as Owlbear gets it). Each icon lot looks at it before
// and after.
//
//   npm run icone                  writes .icone/tavola.html (out of git) and says where it is
//   npm run icone -- --schermata   also takes a screenshot (.icone/tavola.png) with Chrome, without a window
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const outDir = path.join(root, ".icone");
// Pictures of tokens, not icons: they stay out of the board.
const isIcon = (file) => file.endsWith(".svg") && !file.startsWith("spell-token-");
const MARKS = new Set(["icon.svg", "plugin-icon.svg", "icon-dev.svg", "plugin-icon-dev.svg"]);

const files = readdirSync(publicDir).filter(isIcon).sort();
const url = (file) => pathToFileURL(path.join(publicDir, file)).href;
const mask = (file, size) => `<span class="m" style="width:${size}px;height:${size}px;-webkit-mask-image:url('${url(file)}');mask-image:url('${url(file)}')"></span>`;
const bytes = (file) => readFileSync(path.join(publicDir, file)).length;

const row = (file) => MARKS.has(file)
  ? `<tr><td class="n">${file}<small>segno, pieno nei suoi colori · ${bytes(file)} byte</small></td><td class="pic"><img src="${url(file)}" width="22"></td>
<td class="dark"><img src="${url(file)}" width="16"><img src="${url(file)}" width="22"><img src="${url(file)}" width="48"></td><td class="light"></td></tr>`
  : `<tr><td class="n">${file}<small>${bytes(file)} byte</small></td><td class="pic"><img src="${url(file)}" width="22"></td>
<td class="dark">${[11, 16, 20, 22, 48].map((size) => mask(file, size)).join("")}</td>
<td class="light">${[16, 22].map((size) => mask(file, size)).join("")}</td></tr>`;

const html = `<!doctype html><meta charset="utf-8"><title>Icone di Take Initiative</title><style>
body{margin:0;padding:16px 20px;background:#14161f;color:#f4f1ff;font:12px "Segoe UI",system-ui,sans-serif}
h1{font-size:17px;margin:0 0 4px}p{margin:0 0 10px;color:rgba(244,241,255,.7)}
table{border-collapse:collapse}td{padding:3px 8px;border-bottom:1px solid #262a3d;vertical-align:middle;white-space:nowrap}
th{text-align:left;font-weight:600;color:rgba(244,241,255,.6);padding:4px 8px}
td.n{width:170px;font-weight:600}td small{display:block;font-weight:400;color:rgba(244,241,255,.55);font-size:10px}
td.pic img{vertical-align:middle;background:#2b2f45;border-radius:4px}
td img{vertical-align:middle;margin-right:10px}
.m{display:inline-block;vertical-align:middle;margin-right:10px;background:#f4f1ff;-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center}
td.light{background:#f4f1ff}td.light .m{background:#1d1d29}
</style>
<h1>Le icone di Take Initiative (${files.length} file di public/)</h1>
<p>«File»: l'immagine com'è, come la riceve Owlbear. «Pagine»: come le disegnano le pagine di Take Initiative e il guscio del VTT, con la maschera del colore del testo, a 11, 16, 20, 22 e 48 pixel; poi su fondo chiaro.</p>
<table><tr><th>Nome</th><th>File</th><th>Pagine · scuro</th><th>chiaro</th></tr>
${files.map(row).join("\n")}
</table>`;

mkdirSync(outDir, { recursive: true });
const page = path.join(outDir, "tavola.html");
writeFileSync(page, html);
console.log(`[icone] ${files.length} icone in ${path.relative(root, page)}`);

if (process.argv.includes("--schermata")) {
  const chrome = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((candidate) => candidate && existsSync(candidate));
  if (!chrome) { console.warn("[icone] Chrome non trovato: niente schermata (CHROME_PATH per indicarlo)."); process.exit(0); }
  const shot = path.join(outDir, "tavola.png");
  const height = 120 + files.length * 57;
  const run = spawnSync(chrome, ["--headless=new", "--disable-gpu", "--allow-file-access-from-files", "--hide-scrollbars",
    `--window-size=900,${height}`, `--screenshot=${shot}`, pathToFileURL(page).href], { stdio: "ignore", timeout: 60_000 });
  if (run.status !== 0 || !existsSync(shot)) { console.warn("[icone] la schermata non è riuscita."); process.exit(1); }
  console.log(`[icone] Schermata in ${path.relative(root, shot)}`);
}
