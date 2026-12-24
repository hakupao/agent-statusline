import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { demoRepo, render, sample } from '../scripts/demo.mjs';

let repo;
before(() => { repo = demoRepo('山田 デモ', 'feature/a-rather-long-branch-name-for-testing'); });
after(() => repo.remove());

const strip = (s) => s.replace(/\x1b\[[\d;]*m/g, '');
const cells = (s) => [...s].reduce((n, ch) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(ch) ? 2 : 1), 0);
function rows(data, options = {}) {
  const out = render(data, { home: repo.home, ...options });
  assert.equal(out.status, 0, out.stderr);
  const plain = strip(out.stdout).trimEnd();
  assert.doesNotMatch(plain, /undefined|NaN|null|\[object|\x1b|\x07/);
  return plain.split('\n');
}
const full = () => ({
  ...sample(repo.cwd), fast_mode: true, session_name: 'name \x1b[31mwith\x07 codes', output_style: { name: 'Explanatory' },
  vim: { mode: 'NORMAL' }, agent: { name: 'security-reviewer' }, worktree: { name: 'my-feature' },
  rate_limits: { ...sample('').rate_limits, spend_limit: { used_percentage: 62.8, resets_at: Date.now() / 1000 + 9e5, period: 'monthly' } },
});

test('shows every segment when there is room', () => {
  const text = rows(full(), { columns: 400 }).join('\n');
  for (const part of ['Opus 5.6', 'high · thinking · fast', '~/projects/山田 デモ', 'feature/a-rather', '+1 ●2 ?1', 'my-feature',
    'PR #42 approved', 'security-reviewer', 'NORMAL', 'Explanatory', 'with', '43% 86k/200k', '91% 52m left', '+156 −23',
    '24% resets 2h13m', '81% resets 3d4h', 'monthly', '1.84', '47m api 12m', 'v2.1.358']) {
    assert.ok(text.includes(part), `missing "${part}" in:\n${text}`);
  }
});

test('never wider than the terminal, at most three rows', () => {
  for (const columns of [240, 160, 120, 100, 80, 60, 40, 30]) {
    for (const data of [full(), sample(repo.cwd)]) {
      const lines = rows(data, { columns });
      assert.ok(lines.length <= 3);
      for (const line of lines) assert.ok(cells(line) <= columns - 4, `${cells(line)} cells at ${columns}: ${line}`);
    }
  }
});

test('keeps the branch in an 80-column terminal', () => {
  assert.match(rows(sample(repo.cwd), { columns: 80 })[0], /feature\/a-rathe/);
});

test('survives missing, null and broken input', () => {
  assert.match(rows({})[0], /Claude/);
  assert.match(rows('{oops')[0], /Claude Code/);
  assert.match(rows('')[0], /Claude Code/);
  const nulls = rows({ model: null, cost: null, context_window: null, effort: null, pr: { number: 7 },
    prompt_cache: { warm: false, caching_observed: true, expires_at: null, hit_ratio: null },
    rate_limits: { five_hour: null, seven_day: { used_percentage: 100, resets_at: null } } }).join('\n');
  assert.match(nulls, /PR #7/);
  assert.match(nulls, /cache cold/);
  assert.match(nulls, / 100%/);
});

test('names the share of the full window when auto-compact is lower', () => {
  const data = { ...sample(repo.cwd), context_window: { total_input_tokens: 190703, context_window_size: 1e6, used_percentage: 48 } };
  assert.match(rows(data)[1], /48% 191k · 19% of 1M/);
});

test('colour modes', () => {
  const colour = (args, env) => render(sample(repo.cwd), { home: repo.home, args, env }).stdout;
  assert.match(colour(['--color=truecolor']), /38;2;/);
  assert.match(colour(['--color=256']), /38;5;\d+m/);
  assert.doesNotMatch(colour(['--color=256']), /38;2;/);
  assert.doesNotMatch(colour([], { NO_COLOR: '1' }), /\x1b/);
  assert.match(colour([], { COLORTERM: 'truecolor' }), /38;2;/);
});

test('--no-icons prints no private-use characters', () => {
  assert.match(rows(sample(repo.cwd)).join(''), /[\ue000-\uf8ff]/);
  assert.doesNotMatch(rows(sample(repo.cwd), { args: ['--no-icons'] }).join(''), /[\ue000-\uf8ff]/);
});

test('passes the data on to Orca, at most every 15 seconds', () => {
  const home = mkdtempSync(join(tmpdir(), 'statusline-orca-'));
  try {
    const hooks = join(home, '.orca', 'agent-hooks');
    mkdirSync(hooks, { recursive: true });
    const log = join(home, 'received.json');
    // Stand-ins for Orca's scripts. The Windows one reads through more.com, as the real one does.
    writeFileSync(join(hooks, 'claude-statusline.cmd'), `@echo off\r\n"%SystemRoot%\\System32\\more.com" >"%~dp0..\\..\\received.json"\r\n`);
    writeFileSync(join(hooks, 'claude-statusline.sh'), `cat > "$HOME/received.json"\n`);
    const data = { ...sample('/tmp/山田太郎'), marker: '江' };
    const env = { ORCA_PANE_KEY: `test:${home}` };
    render(data, { home, env });
    assert.deepEqual(JSON.parse(readFileSync(log, 'utf8')), data);
    rmSync(log);
    render(data, { home, env });
    assert.ok(!existsSync(log), 'second call should be throttled');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
