// Sample data and a throwaway git repo, shared by the preview, the screenshots and the tests.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'statusline.mjs');

// A fake home folder with ~/projects/<name> in it: 1 staged, 2 changed, 1 untracked file.
export function demoRepo(name = 'demo', branch = 'main') {
  const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'statusline-demo-')));
  const cwd = join(home, 'projects', name);
  mkdirSync(cwd, { recursive: true });
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Demo', '-c', 'user.email=demo@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, stdio: 'ignore' });
  const write = (file, text) => writeFileSync(join(cwd, file), text);
  git('init', '-b', branch);
  for (const f of ['a', 'b', 'c']) write(f, '1');
  git('add', '.');
  git('commit', '-m', 'first');
  for (const f of ['a', 'b', 'c']) write(f, '22');
  git('add', 'a');
  write('new', '');
  return { home, cwd, remove: () => rmSync(home, { recursive: true, force: true, maxRetries: 5 }) };
}

export function sample(cwd) {
  const now = Date.now() / 1000;
  return {
    session_id: 'demo', cwd, version: '2.1.358',
    model: { id: 'claude-opus-5-6', display_name: 'Opus 5.6' },
    workspace: { current_dir: cwd, project_dir: cwd, added_dirs: [] },
    output_style: { name: 'default' }, effort: { level: 'high' }, thinking: { enabled: true },
    context_window: { total_input_tokens: 86000, context_window_size: 200000, used_percentage: 43 },
    prompt_cache: { warm: true, caching_observed: true, expires_at: now + 3150, hit_ratio: 0.91 },
    cost: { total_cost_usd: 1.84, total_duration_ms: 2820000, total_api_duration_ms: 720000, total_lines_added: 156, total_lines_removed: 23 },
    rate_limits: {
      five_hour: { used_percentage: 24, resets_at: now + 8010 },
      seven_day: { used_percentage: 81, resets_at: now + 274000 },
    },
    pr: { number: 42, url: 'https://example.com', review_state: 'approved' },
  };
}

export function render(data, { columns = 120, args = [], home, env = {} } = {}) {
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(ORCA_|NO_COLOR|COLUMNS|CLAUDE_)/.test(k)));
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    input: typeof data === 'string' ? data : JSON.stringify(data), encoding: 'utf8', timeout: 20_000,
    env: { ...clean, ...(home ? { HOME: home, USERPROFILE: home } : {}), ...(columns ? { COLUMNS: String(columns) } : {}), ...env },
  });
}
