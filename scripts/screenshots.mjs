// Renders the README images from the real script output. Needs Chrome or Edge and MesloLGM Nerd Font.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { demoRepo, render, sample } from './demo.mjs';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const browser = process.env.BROWSER_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => existsSync(p));
if (!browser) throw new Error('No Chrome or Edge found. Set BROWSER_PATH.');

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function toHtml(ansi) {
  let html = '';
  for (const [, code, text] of ansi.matchAll(/\x1b\[([\d;]*)m|([^\x1b]+)/g)) {
    if (text !== undefined) html += escape(text);
    else if (code === '0') html += '</span>';
    else html += `<span style="${code.startsWith('1;') ? 'font-weight:700;' : ''}color:rgb(${code.match(/38;2;([\d;]+)/)[1].replace(/;/g, ',')})">`;
  }
  return html.trimEnd();
}

const css = `
  * { box-sizing: border-box; margin: 0 }
  body { width: 1200px; min-height: 100vh; padding: 0 48px; display: flex; flex-direction: column; justify-content: center; font-family: 'Segoe UI', system-ui, sans-serif; color: #cdd6f4;
    background: radial-gradient(700px 380px at 8% 0%, #cba6f755, transparent), radial-gradient(700px 420px at 95% 10%, #89b4fa4d, transparent),
      radial-gradient(800px 420px at 60% 115%, #7fe0c340, transparent), #11111b }
  .window { background: #1e1e2ef2; border: 1px solid #ffffff1f; border-radius: 14px; box-shadow: 0 24px 60px #0009; overflow: hidden }
  .bar { display: flex; gap: 8px; padding: 14px 16px } .bar i { width: 12px; height: 12px; border-radius: 50% }
  pre { font: 16px/1.6 'MesloLGM Nerd Font Mono', 'MesloLGM Nerd Font', monospace; white-space: pre }
  .body { padding: 6px 24px 22px } .prompt { border: solid #585b70; border-width: 1px 0; padding: 9px 2px; margin-bottom: 12px; color: #7f849c }
  .card { background: #1e1e2ef2; border: 1px solid #ffffff1f; border-radius: 12px; padding: 16px 22px 18px; margin-bottom: 16px; width: max-content; max-width: 100% }
  .card:last-child { margin-bottom: 0 } .card b { display: block; font-size: 14px; font-weight: 600; color: #a6adc8; margin-bottom: 8px }`;
const dots = '<div class="bar"><i style="background:#f38ba8"></i><i style="background:#f9e2af"></i><i style="background:#a6e3a1"></i></div>';

const repo = demoRepo();
const work = mkdtempSync(join(tmpdir(), 'statusline-shots-'));
try {
  const line = (columns, args = []) => `<pre>${toHtml(render(sample(repo.cwd), { home: repo.home, columns, args: [...args, '--color=truecolor'] }).stdout)}</pre>`;
  const shots = {
    hero: [310, `<div class="window">${dots}<div class="body"><pre class="prompt">&gt; <span style="color:#cdd6f4">▌</span></pre>${line(112)}</div></div>`],
    variants: [580, `<div class="card"><b>--no-icons</b>${line(112, ['--no-icons'])}</div>
      <div class="card"><b>80 columns</b>${line(80)}</div><div class="card"><b>50 columns</b>${line(50)}</div>`],
  };
  for (const [name, [height, body]] of Object.entries(shots)) {
    const page = join(work, `${name}.html`);
    writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${body}</body>`);
    const out = join(assets, `${name}.png`);
    rmSync(out, { force: true });
    spawnSync(browser, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2', `--user-data-dir=${join(work, 'profile')}`,
      `--window-size=1200,${height}`, `--screenshot=${out}`, pathToFileURL(page).href], { stdio: 'ignore', timeout: 40_000 });
    if (!existsSync(out)) throw new Error(`${name}.png was not created`);
    console.log(out);
  }
} finally {
  repo.remove();
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
