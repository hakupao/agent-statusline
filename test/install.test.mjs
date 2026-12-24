import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const INSTALLER = join(dirname(fileURLToPath(import.meta.url)), '..', 'install.mjs');

function withConfig(settings, body) {
  // A space and CJK characters in the path, as in many real home folders.
  const dir = mkdtempSync(join(tmpdir(), 'statusline 設定-'));
  const file = join(dir, 'settings.json');
  if (settings !== undefined) writeFileSync(file, typeof settings === 'string' ? settings : JSON.stringify(settings, null, 2) + '\n');
  const install = (...args) => spawnSync(process.execPath, [INSTALLER, ...args], {
    encoding: 'utf8', timeout: 60_000, env: { ...process.env, CLAUDE_CONFIG_DIR: dir },
  });
  const read = () => JSON.parse(readFileSync(file, 'utf8'));
  try { body({ dir, file, install, read }); } finally { rmSync(dir, { recursive: true, force: true }); }
}
const ok = (r) => assert.equal(r.status, 0, r.stdout + r.stderr);

test('installs without a settings file, and the command runs', () => withConfig(undefined, ({ install, read }) => {
  ok(install());
  const { command, type, refreshInterval } = read().statusLine;
  assert.equal(type, 'command');
  assert.equal(refreshInterval, 30);
  const run = spawnSync(command, { shell: true, input: '{}', encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /Claude/);
}));

test('changes only statusLine, and uninstall restores the file exactly', () => {
  const before = { model: 'opus', permissions: { allow: ['Bash(ls *)'] }, theme: 'テーマ' };
  withConfig(before, ({ dir, file, install, read }) => {
    const original = readFileSync(file, 'utf8');
    ok(install());
    const { statusLine, ...rest } = read();
    assert.deepEqual(rest, before);
    assert.ok(statusLine);
    ok(install('--uninstall'));
    assert.equal(readFileSync(file, 'utf8'), original);
    assert.ok(!existsSync(join(dir, 'statusline.mjs')));
  });
});

test('does not touch another status line without --replace', () => {
  const other = { type: 'command', command: 'my-own-line', padding: 1 };
  withConfig({ statusLine: other }, ({ dir, install, read }) => {
    assert.equal(install().status, 3);
    assert.deepEqual(read().statusLine, other);
    assert.ok(!existsSync(join(dir, 'statusline.mjs')));
    ok(install('--replace'));
    assert.match(read().statusLine.command, /statusline\.mjs/);
    ok(install('--uninstall'));
    assert.deepEqual(read().statusLine, other);
  });
});

test("replaces Orca's command without asking, and can restore it", () => {
  const orca = { type: 'command', command: 'if [ -f "${HOME-}/.orca/agent-hooks/claude-statusline.sh" ]; then :; fi' };
  withConfig({ statusLine: orca }, ({ install, read }) => {
    ok(install());
    assert.match(read().statusLine.command, /statusline\.mjs/);
    ok(install());
    ok(install('--uninstall'));
    assert.deepEqual(read().statusLine, orca);
  });
});

test('update keeps the icon choice, own options and an edited script', () => withConfig({}, ({ dir, file, install, read }) => {
  ok(install('--no-icons'));
  assert.match(read().statusLine.command, /--no-icons$/);
  const changed = read();
  changed.statusLine.command += ' --color=256';
  changed.statusLine.padding = 2;
  writeFileSync(file, JSON.stringify(changed));
  const script = join(dir, 'statusline.mjs');
  writeFileSync(script, readFileSync(script, 'utf8') + '// my edit\n');
  ok(install());
  assert.deepEqual(read(), changed);
  assert.match(readFileSync(`${script}.bak`, 'utf8'), /my edit/);
  ok(install('--icons'));
  assert.doesNotMatch(read().statusLine.command, /--no-icons/);
  assert.equal(read().statusLine.padding, 2);
}));

test('later runs keep the first backup, and the installed copy can switch icons and uninstall', () => {
  const other = { type: 'command', command: 'my-own-line' };
  withConfig({ statusLine: other }, ({ dir, file, install, read }) => {
    const original = readFileSync(file, 'utf8');
    ok(install('--replace'));
    const copy = (...args) => spawnSync(process.execPath, [join(dir, 'statusline-install.mjs'), ...args], {
      encoding: 'utf8', timeout: 60_000, env: { ...process.env, CLAUDE_CONFIG_DIR: dir },
    });
    ok(copy('--no-icons'));
    assert.match(read().statusLine.command, /--no-icons$/);
    assert.equal(readFileSync(`${file}.before-agent-statusline`, 'utf8'), original);
    ok(copy('--uninstall'));
    assert.equal(readFileSync(file, 'utf8'), original);
    for (const name of ['statusline.mjs', 'statusline-install.mjs', 'statusline.previous.json']) {
      assert.ok(!existsSync(join(dir, name)), `${name} left behind`);
    }
  });
});

test('leaves invalid settings alone', () => withConfig('{ "model": "opus", }', ({ file, install }) => {
  assert.equal(install().status, 1);
  assert.equal(readFileSync(file, 'utf8'), '{ "model": "opus", }');
}));
