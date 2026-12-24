#!/usr/bin/env node
// agent-statusline: a three-row status line for Claude Code.
// https://github.com/hakupao/agent-statusline (MIT)
//
// Claude Code runs this script, sends session data as JSON on stdin, and shows what it prints.
// The script makes no network requests of its own.
//
// Options:
//   --no-icons                        plain symbols, for terminals without a Nerd Font
//   --color=auto|truecolor|256|none   auto detects the terminal; NO_COLOR also turns colours off
//
// Change icons or uninstall: node statusline-install.mjs --icons | --no-icons | --uninstall
// (it is next to this script).
//
// Debugging: create a folder named statusline-debug next to this script, and the last input and
// output are saved there.
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GIT_CACHE_MS = 5_000;
const GIT_TIMEOUT_MS = 1_000;
const ORCA_INTERVAL_MS = 15_000; // Orca's own script ignores calls closer together than this.
const ORCA_TIMEOUT_MS = 1_500;

// ---------- colours and icons ----------

// Change these to recolour everything.
const C = {
  pink: '#f5a2d8', mauve: '#cba6f7', blue: '#89b4fa', sky: '#74d7ec', teal: '#7fe0c3',
  green: '#a6e3a1', yellow: '#f9e2af', peach: '#fab387', red: '#f38ba8',
  dim: '#7f849c', faint: '#45475a',
};
const args = process.argv.slice(2);

function detectColor(env) {
  if (env.NO_COLOR) return 'none';
  if (/truecolor|24bit/i.test(env.COLORTERM ?? '') || process.platform === 'win32') return 'truecolor';
  if (/direct|kitty|ghostty|alacritty|wezterm/i.test(env.TERM ?? '')) return 'truecolor';
  if (/^(iTerm\.app|vscode|WezTerm|ghostty|WarpTerminal|Hyper|Tabby)$/i.test(env.TERM_PROGRAM ?? '')) return 'truecolor';
  if (env.TERMINAL_EMULATOR === 'JetBrains-JediTerm') return 'truecolor';
  return '256';
}
const colorArg = args.find((a) => a.startsWith('--color='))?.slice(8);
const COLOR = ['truecolor', '256', 'none'].includes(colorArg) ? colorArg : detectColor(process.env);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Nearest colour in the 6x6x6 cube or the grey ramp of the 256-colour palette.
function to256(c) {
  const levels = [0, 95, 135, 175, 215, 255];
  const near = c.map((v) => levels.reduce((best, l, i) => (Math.abs(l - v) < Math.abs(levels[best] - v) ? i : best), 0));
  const grey = Math.min(23, Math.max(0, Math.round((c.reduce((x, y) => x + y) / 3 - 8) / 10)));
  const distance = (d) => d.reduce((sum, v, i) => sum + (v - c[i]) ** 2, 0);
  return distance(near.map((i) => levels[i])) <= distance(Array(3).fill(8 + grey * 10))
    ? 16 + 36 * near[0] + 6 * near[1] + near[2]
    : 232 + grey;
}
function paint(hex, s, bold) {
  if (COLOR === 'none') return s;
  const colour = COLOR === '256' ? `5;${to256(rgb(hex))}` : `2;${rgb(hex).join(';')}`;
  return `\x1b[${bold ? '1;' : ''}38;${colour}m${s}\x1b[0m`;
}
const dim = (s) => paint(C.dim, s);
const SEP = paint(C.faint, ' │ ');

const ICONS = !args.includes('--no-icons');
const icon = (glyph, plain = '') => (ICONS ? `${glyph} ` : plain);
const I = {
  model: icon('\uf2db', '◆ '), dir: icon('\uf07b'), branch: icon('\ue0a0', '⎇ '),
  pr: icon('\uf407'), ctx: icon('\uf080'), cache: icon('\uf1c0'),
  clock: icon('\uf017'), calendar: icon('\uf073'), cost: icon('\uf155', '$'),
};

const STOPS = [C.green, C.yellow, C.peach, C.red].map(rgb);
function gradient(t) {
  const x = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(x));
  const mix = STOPS[i].map((v, k) => Math.round(v + (STOPS[i + 1][k] - v) * (x - i)));
  return '#' + mix.map((v) => v.toString(16).padStart(2, '0')).join('');
}
function bar(p, width) {
  const filled = p > 0 ? Math.min(width, Math.max(1, Math.round((p / 100) * width))) : 0;
  let s = '';
  for (let i = 0; i < width; i++) {
    s += i < filled ? paint(gradient(i / (width - 1)), '█') : paint(C.faint, '░');
  }
  return s;
}
const percent = (p) => paint(gradient(p / 100), ' ' + `${Math.round(p)}%`.padStart(3), true);

// ---------- text helpers ----------

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// Names come from repos and sessions: drop control characters so they can't send escape codes.
const clean = (v) => (typeof v === 'string' ? v.replace(/[\x00-\x1f\x7f-\x9f]/g, '').trim() : '');

const charWidth = (cp) =>
  (cp >= 0x300 && cp <= 0x36f) || (cp >= 0x200b && cp <= 0x200f) || (cp >= 0xfe00 && cp <= 0xfe0f) ? 0
    : (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
      (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe6f) || (cp >= 0xff00 && cp <= 0xff60) ||
      (cp >= 0xffe0 && cp <= 0xffe6) || (cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x20000 && cp <= 0x3fffd) ? 2
      : 1;
function width(s) {
  let w = 0;
  for (const ch of s.replace(/\x1b\[[\d;]*m/g, '')) w += charWidth(ch.codePointAt(0));
  return w;
}
function clip(s, max) {
  if (width(s) <= max) return s;
  let out = '';
  for (const ch of s) {
    if (width(out + ch) > max - 1) break;
    out += ch;
  }
  return out + '…';
}
const tokens = (n) =>
  n >= 999_500 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n);
function duration(ms) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}m`;
  return `${Math.floor(m / 1440)}d${Math.floor((m % 1440) / 60)}h`;
}
const until = (epochSeconds) => duration(epochSeconds * 1000 - Date.now());

function paths(dir) {
  let p = clean(dir).replace(/\\/g, '/');
  const home = homedir().replace(/\\/g, '/');
  const lower = p.toLowerCase();
  if (lower === home.toLowerCase()) p = '~';
  else if (lower.startsWith(home.toLowerCase() + '/')) p = '~' + p.slice(home.length);
  const parts = p.split('/').filter(Boolean);
  return [p, parts.length > 3 ? `…/${parts.slice(-2).join('/')}` : p, clip(parts.at(-1) ?? p, 24)];
}

// ---------- git ----------

// One private folder per user, so a shared temp folder is safe.
const cacheDir = join(tmpdir(), `agent-statusline-${process.getuid?.() ?? 'user'}`);
try { mkdirSync(cacheDir, { recursive: true, mode: 0o700 }); } catch {}
const cacheFile = (kind, key) =>
  join(cacheDir, `${kind}-${createHash('sha1').update(key).digest('hex').slice(0, 16)}`);

function parseGit(out) {
  const g = { branch: '', ahead: 0, behind: 0, staged: 0, changed: 0, untracked: 0, conflicts: 0, stash: 0 };
  let oid = '';
  for (const line of out.split('\n')) {
    if (line.startsWith('# branch.oid ')) oid = line.slice(13, 20);
    else if (line.startsWith('# branch.head ')) g.branch = line.slice(14).trim();
    else if (line.startsWith('# branch.ab ')) {
      const m = line.match(/\+(\d+) -(\d+)/);
      if (m) [g.ahead, g.behind] = [+m[1], +m[2]];
    } else if (line.startsWith('# stash ')) g.stash = +line.slice(8);
    else if (/^[12] /.test(line)) {
      if (line[2] !== '.') g.staged++;
      if (line[3] !== '.') g.changed++;
    } else if (line.startsWith('u ')) g.conflicts++;
    else if (line.startsWith('? ')) g.untracked++;
  }
  if (g.branch === '(detached)') g.branch = `@${oid}`;
  return g;
}

function git(cwd) {
  if (!cwd) return Promise.resolve(null);
  const file = cacheFile('git', cwd);
  let cached = null;
  try {
    cached = JSON.parse(readFileSync(file, 'utf8'));
    if (Date.now() - cached.at < GIT_CACHE_MS) return Promise.resolve(cached.git);
  } catch {}
  return new Promise((resolve) => {
    execFile(
      'git',
      ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '--show-stash'],
      { cwd, timeout: GIT_TIMEOUT_MS, windowsHide: true, maxBuffer: 16 << 20 },
      (err, out) => {
        // Too slow this time: keep showing the previous result.
        if (err?.killed) return resolve(cached?.git ?? null);
        const result = err ? null : parseGit(out);
        try { writeFileSync(file, JSON.stringify({ at: Date.now(), git: result })); } catch {}
        resolve(result);
      },
    );
  });
}

// ---------- Orca ----------

// The Orca app (https://github.com/stablyai/orca) installs its own invisible status line command to
// read usage limits. The installer replaces that command, so the same data is passed on to it here.
// Outside Orca this does nothing.

// Orca's script pipes its input through more.com, which corrupts UTF-8 on a Japanese code page
// (for example a CJK user name in a path), so send it as pure ASCII JSON.
const asciiJson = (data) =>
  JSON.stringify(data).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

function forwardToOrca(data) {
  const pane = process.env.ORCA_PANE_KEY;
  const windows = process.platform === 'win32';
  const script = join(homedir(), '.orca', 'agent-hooks', `claude-statusline.${windows ? 'cmd' : 'sh'}`);
  if (!pane || !data.rate_limits || !existsSync(script)) return Promise.resolve();
  const stamp = cacheFile('orca', pane);
  try {
    if (Date.now() - statSync(stamp).mtimeMs < ORCA_INTERVAL_MS) return Promise.resolve();
  } catch {}
  return new Promise((resolve) => {
    const [command, params] = windows
      ? ['cmd.exe', ['/d', '/s', '/c', `""${script}""`]]
      : ['/bin/sh', [script]];
    const child = spawn(command, params, {
      stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, windowsVerbatimArguments: windows,
    });
    const timer = setTimeout(() => { child.kill(); resolve(); }, ORCA_TIMEOUT_MS);
    child.on('error', () => { clearTimeout(timer); resolve(); });
    child.on('exit', () => {
      clearTimeout(timer);
      try { writeFileSync(stamp, ''); } catch {}
      resolve();
    });
    child.stdin.on('error', () => {});
    child.stdin.end(asciiJson(data));
  });
}

// ---------- layout ----------

// A segment is { keep, forms }: forms go from full to short, and keep says how long it
// survives when space runs out (higher stays longer).
const seg = (keep, ...forms) => ({ keep, forms, at: 0 });
const current = (s) => s.forms[s.at] ?? '';

function fit(segments, max) {
  const row = segments.filter(Boolean);
  const fits = () => width(row.map(current).filter(Boolean).join(SEP)) <= max;
  const byKeep = [...row].sort((a, b) => a.keep - b.keep);
  const hide = (s) => { s.at = s.forms.length; };
  // 1. Extras (version, session name, style) go before anything useful is shortened.
  for (const s of byKeep) if (s.keep <= 2 && !fits()) hide(s);
  if (fits()) return row;
  // 2. Make everything short, and hide the least important until the row fits.
  for (const s of row) if (current(s)) s.at = s.forms.length - 1;
  for (const s of byKeep.slice(0, -1)) if (!fits()) hide(s);
  // 3. Give the free space back one step at a time, most important first.
  for (let grew = true; grew;) {
    grew = false;
    for (const s of [...byKeep].reverse()) {
      if (s.at === 0 || !current(s)) continue;
      s.at--;
      if (fits()) grew = true;
      else s.at++;
    }
  }
  return row;
}

function rows(d, g, max) {
  const cost = d.cost ?? {};
  const ctx = d.context_window ?? {};
  const cache = d.prompt_cache;
  const limits = d.rate_limits ?? {};

  // Row 1: model and place
  const name = clean(d.model?.display_name) || 'Claude';
  const modes = [
    clean(d.effort?.level) && paint(C.pink, clean(d.effort.level)),
    d.thinking?.enabled && paint(C.pink, 'thinking'),
    d.fast_mode && paint(C.yellow, 'fast', true),
  ].filter(Boolean).join(dim(' · '));
  const model = paint(C.mauve, I.model + name, true);
  const dirs = paths(d.workspace?.current_dir ?? d.cwd ?? '').map((p) => p && paint(C.blue, I.dir + p, true));

  let branch = null;
  if (g?.branch) {
    const marks = [
      [g.conflicts, '✖', C.red], [g.staged, '+', C.green], [g.changed, '●', C.yellow],
      [g.untracked, '?', C.peach], [g.ahead, '↑', C.sky], [g.behind, '↓', C.pink], [g.stash, '≡', C.mauve],
    ].filter(([n]) => n > 0).map(([n, sign, colour]) => paint(colour, sign + n)).join(' ');
    const label = (max) => paint(C.green, I.branch + clip(clean(g.branch), max), true);
    branch = seg(8, [label(40), marks].filter(Boolean).join(' '), [label(16), marks].filter(Boolean).join(' '));
  }
  const worktree = clean(d.worktree?.name) || clean(d.workspace?.git_worktree);
  const review = clean(d.pr?.review_state).replace(/_/g, ' ');
  const reviewColour = { approved: C.green, 'changes requested': C.red }[review] ?? C.dim;
  const pr = num(d.pr?.number) !== null &&
    paint(C.peach, `${I.pr}${d.pr.kind === 'mr' ? 'MR !' : 'PR #'}${d.pr.number}`);
  const style = clean(d.output_style?.name);

  const row1 = [
    seg(10, modes ? `${model} ${modes}` : model, model),
    dirs[0] && seg(9, ...dirs),
    branch,
    worktree && seg(4, dim('worktree ') + paint(C.teal, clip(worktree, 24))),
    pr && seg(6, review ? `${pr} ${paint(reviewColour, review)}` : pr, pr),
    clean(d.agent?.name) && seg(5, dim('agent ') + paint(C.pink, clip(clean(d.agent.name), 24))),
    clean(d.vim?.mode) && seg(7, paint(C.yellow, clean(d.vim.mode), true)),
    style && style !== 'default' && seg(2, dim('style ') + paint(C.teal, clip(style, 20))),
    clean(d.session_name) && seg(1, dim(clip(clean(d.session_name), 32))),
  ];

  // Row 2: this conversation
  const used = num(ctx.used_percentage);
  const size = num(ctx.context_window_size);
  const inContext = num(ctx.total_input_tokens);
  const ctxLabel = paint(C.sky, `${I.ctx}ctx`);
  const ctxPercent = used === null ? dim(' --%') : percent(used);
  // used_percentage counts up to the auto-compact point, which can be far below the full window.
  // When the two differ, name the share of the full window separately.
  const filled = used !== null && inContext ? inContext : 0;
  const share = size ? (filled / size) * 100 : 0;
  const ctxTokens = !size ? '' : filled && Math.abs(used - share) > 2
    ? dim(` ${tokens(filled)} · ${Math.round(share)}% of ${tokens(size)}`)
    : dim(` ${tokens(filled)}/${tokens(size)}`);
  const context = seg(10,
    `${ctxLabel} ${bar(used ?? 0, 16)}${ctxPercent}${ctxTokens}`,
    `${ctxLabel} ${bar(used ?? 0, 8)}${ctxPercent}`,
    `${ctxLabel}${ctxPercent}`);

  let cacheSeg = null;
  if (cache?.caching_observed) {
    const ratio = num(cache.hit_ratio);
    const label = paint(C.teal, `${I.cache}cache`);
    // For the cache a high number is good, so the colours run the other way.
    const hit = ratio === null ? '' : ' ' + paint(gradient(1 - ratio), `${Math.round(ratio * 100)}%`, true);
    const warm = cache.warm && num(cache.expires_at) !== null && cache.expires_at * 1000 > Date.now();
    cacheSeg = seg(6, `${label}${hit}${warm ? dim(` ${until(cache.expires_at)} left`) : paint(C.sky, ' cold')}`, `${label}${hit}`);
  }
  const [added, removed] = [num(cost.total_lines_added) ?? 0, num(cost.total_lines_removed) ?? 0];
  const row2 = [
    context,
    cacheSeg,
    (added || removed) && seg(5, `${paint(C.green, `+${added}`)} ${paint(C.red, `−${removed}`)}`),
  ];

  // Row 3: limits and spending
  const limit = (win, label, cells, keep) => {
    const p = num(win?.used_percentage);
    if (p === null) return null;
    const reset = num(win.resets_at) === null ? '' : dim(` resets ${until(win.resets_at)}`);
    return seg(keep, `${label} ${bar(p, cells)}${percent(p)}${reset}`, `${label} ${bar(p, cells / 2)}${percent(p)}`, `${label}${percent(p)}`);
  };
  const spend = limits.spend_limit;
  const usd = num(cost.total_cost_usd);
  const api = num(cost.total_api_duration_ms);
  const time = num(cost.total_duration_ms);
  const row3 = [
    limit(limits.five_hour, paint(C.sky, `${I.clock}5h`) + ' ', 16, 10),
    limit(limits.seven_day, paint(C.sky, `${I.calendar}7d`), 10, 9),
    limit(spend, paint(C.sky, `${I.cost}${clean(spend?.period) || 'spend'}`), 10, 8),
    usd !== null && seg(7, paint(C.yellow, I.cost + usd.toFixed(2), true)),
    time !== null && seg(4, paint(C.mauve, duration(time)) + (api ? dim(` api ${duration(api)}`) : ''), paint(C.mauve, duration(time))),
    clean(d.version) && seg(1, dim(`v${clean(d.version)}`)),
  ];

  const fitted = [row1, row2, row3].map((r) => fit(r, max));

  // Line up the first separator of rows 2 and 3 when there is room.
  const [a, b] = [fitted[1][0], fitted[2][0]];
  if (a && b && (limits.five_hour || limits.seven_day)) {
    const target = Math.max(width(current(a)), width(current(b)));
    for (const [first, row] of [[a, fitted[1]], [b, fitted[2]]]) {
      const pad = target - width(current(first));
      const total = width(row.map(current).filter(Boolean).join(SEP));
      if (pad > 0 && total + pad <= max && row.filter(current).length > 1) first.forms[first.at] += ' '.repeat(pad);
    }
  }
  return fitted.map((r) => r.map(current).filter(Boolean).join(SEP)).filter(Boolean);
}

// ---------- main ----------

let output = paint(C.mauve, `${I.model}Claude Code`, true);
try {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const raw = Buffer.concat(chunks);
  const data = JSON.parse(raw.toString('utf8'));
  const columns = parseInt(process.env.COLUMNS, 10);
  const max = Math.max(20, (columns > 0 ? columns : 120) - 4);
  const [g] = await Promise.all([git(data.workspace?.current_dir ?? data.cwd), forwardToOrca(data)]);
  output = rows(data, g, max).join('\n');

  const debug = join(dirname(fileURLToPath(import.meta.url)), 'statusline-debug');
  if (existsSync(debug)) {
    writeFileSync(join(debug, 'input.json'), raw);
    writeFileSync(join(debug, 'output.txt'), output);
  }
} catch (err) {
  console.error(err); // shown by `claude --debug`
}
process.stdout.write(output + '\n');
