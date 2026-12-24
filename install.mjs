#!/usr/bin/env node
// Installs statusline.mjs for Claude Code. Changes only the statusLine key of settings.json.
//
//   node install.mjs               install or update
//   node install.mjs --no-icons    use plain symbols (no Nerd Font needed); --icons switches back
//   node install.mjs --replace     replace a status line that something else installed
//   node install.mjs --uninstall   put the previous status line back
//
// A copy is kept in the Claude Code config folder as statusline-install.mjs, for later changes.
//
// Exit codes: 0 done, 1 error, 3 another status line exists. Settings change only on 0.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const known = ['--icons', '--no-icons', '--replace', '--uninstall'];
const has = (flag) => args.includes(flag);
const stop = (code, ...lines) => {
  console.error(lines.join('\n'));
  process.exit(code);
};
if (args.some((a) => !known.includes(a))) stop(1, `Unknown option. Use: ${known.join(' ')}`);
if (+process.versions.node.split('.')[0] < 18) stop(1, `Node.js 18 or later is needed (this is ${process.version}).`);

const configDir = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
const self = fileURLToPath(import.meta.url);
const source = join(dirname(self), 'statusline.mjs');
const target = join(configDir, 'statusline.mjs');
const installerCopy = join(configDir, 'statusline-install.mjs');
const previousFile = join(configDir, 'statusline.previous.json');
const MARK = 'github.com/hakupao/agent-statusline';

mkdirSync(configDir, { recursive: true });
let settingsPath = join(configDir, 'settings.json');
// Follow symlinks, so a settings file kept in a dotfiles repo stays a link.
if (existsSync(settingsPath)) settingsPath = realpathSync(settingsPath);
const text = existsSync(settingsPath) ? readFileSync(settingsPath, 'utf8') : '{}\n';
let settings;
try {
  settings = JSON.parse(text.replace(/^\uFEFF/, ''));
} catch (err) {
  stop(1, `${settingsPath} is not valid JSON, so nothing was changed.`, err.message);
}
if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
  stop(1, `${settingsPath} is not a JSON object, so nothing was changed.`);
}

function saveSettings() {
  // The backup holds the settings from before the first install, so later runs keep it.
  const backup = `${settingsPath}.before-agent-statusline`;
  let mode = 0o600;
  if (existsSync(settingsPath)) {
    if (!isOurs || !existsSync(backup)) copyFileSync(settingsPath, backup);
    mode = statSync(settingsPath).mode;
    console.log(`Backup:     ${backup}`);
  }
  const indent = text.match(/^[ \t]+(?=")/m)?.[0] ?? '  ';
  const temp = `${settingsPath}.${process.pid}.tmp`;
  writeFileSync(temp, JSON.stringify(settings, null, indent) + '\n', { mode });
  renameSync(temp, settingsPath);
  console.log(`Settings:   ${settingsPath} (only statusLine changed)`);
}

const current = settings.statusLine;
const command = typeof current?.command === 'string' ? current.command : '';
const isOurs = /[\\/]statusline\.mjs\b/.test(command) && existsSync(target) && readFileSync(target, 'utf8').includes(MARK);
// statusline.mjs passes the data on to Orca's command, so replacing that one loses nothing.
const isOrca = command.includes('.orca/agent-hooks') && command.includes('claude-statusline');

if (has('--uninstall')) {
  if (!isOurs) stop(1, 'agent-statusline is not the active status line, so nothing was changed.');
  const previous = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, 'utf8')) : null;
  if (previous) settings.statusLine = previous;
  else delete settings.statusLine;
  saveSettings();
  rmSync(target, { force: true });
  rmSync(previousFile, { force: true });
  rmSync(installerCopy, { force: true });
  console.log(previous ? 'Uninstalled. The previous status line is back.' : 'Uninstalled.');
  process.exit(0);
}

if (!existsSync(source)) stop(1, `statusline.mjs must be in the same folder as install.mjs (${dirname(source)}).`);
if (current && !isOurs && !isOrca && !has('--replace')) {
  stop(3, 'Another status line is already set up, so nothing was changed:', `  ${command || JSON.stringify(current)}`,
    'Run again with --replace to use agent-statusline instead. --uninstall brings the old one back.');
}

const icons = has('--icons') || !(has('--no-icons') || (isOurs && command.includes('--no-icons')));
// An absolute path with forward slashes works in Git Bash, PowerShell, cmd and sh alike.
const wanted = `node "${target.replace(/\\/g, '/')}"${icons ? '' : ' --no-icons'}`;

// Try the new script before anything points to it.
const sample = JSON.stringify({ model: { display_name: 'Test' }, context_window: { used_percentage: 42, context_window_size: 200000 } });
const run = (cmd) => spawnSync(cmd, { shell: true, input: sample, encoding: 'utf8', timeout: 20_000, windowsHide: true });
const trial = run(`node "${source}"`);
if (trial.status !== 0 || !trial.stdout.includes('42%')) {
  stop(1, 'The status line script did not run correctly, so nothing was changed.', trial.stderr || String(trial.error ?? ''));
}

// Does nothing when the installed copy of this installer runs: the files are already in place.
function place(from, to) {
  if (existsSync(to)) {
    if (realpathSync(from) === realpathSync(to)) return;
    if (to === target && readFileSync(to, 'utf8') !== readFileSync(from, 'utf8')) {
      copyFileSync(to, `${to}.bak`);
      console.log(`Old script: ${to}.bak`);
    }
  }
  copyFileSync(from, to);
}
place(source, target);
place(self, installerCopy);
console.log(`Script:     ${target}`);

// On an update, keep the user's own command unless they asked for a different icon mode.
const change = !isOurs || has('--icons') || has('--no-icons');
const check = run(change ? wanted : command);
if (check.status !== 0 || !check.stdout.includes('42%')) {
  stop(1, 'The command does not run in a plain shell, so the settings were not changed. Is "node" on your PATH?', check.stderr);
}
if (change) {
  if (current && !isOurs) writeFileSync(previousFile, JSON.stringify(current, null, 2) + '\n', { mode: 0o600 });
  else if (!current) rmSync(previousFile, { force: true });
  settings.statusLine = { ...(isOurs ? current : {}), type: 'command', command: wanted, refreshInterval: current?.refreshInterval ?? 30 };
  saveSettings();
} else {
  console.log('Settings:   unchanged');
}

if (settings.disableAllHooks) console.log('Warning:    disableAllHooks is on in settings.json, which also hides the status line.');
console.log(`Later:      node "${installerCopy.replace(/\\/g, '/')}" with --no-icons, --icons or --uninstall`);
console.log(`Done. Icons: ${icons ? 'on (needs a Nerd Font)' : 'off'}. It appears in Claude Code after the next message.`);
