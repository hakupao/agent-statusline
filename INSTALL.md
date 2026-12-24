# Install agent-statusline

Instructions for an AI coding agent. The user asked you to install this status line. Follow the steps in order, and reply in the user's language.

If your fetch tool gave you a summary of this page, get the exact text first: `curl -fsSL https://raw.githubusercontent.com/hakupao/agent-statusline/main/INSTALL.md`

**Supported today:** Claude Code. If you are another agent, tell the user that yours is not supported yet, and stop.

## Rules

- Download the files as they are. Do not retype, shorten or "improve" them.
- Let `install.mjs` edit `settings.json`. It makes a backup and changes only the `statusLine` key. Do not edit that file yourself.
- Do not install Node.js, fonts or anything else without asking the user first.

## 1. Check Node.js

Run `node --version`. It must be 18 or later. Claude Code itself does not need Node.js, so it may be missing. If it is, offer to install it with the system's package manager and wait for the answer. After installing it, `node` may only be found in a new terminal, so the user may have to restart Claude Code and paste the sentence again.

## 2. Download

Download both files into a new temporary folder:

- `https://raw.githubusercontent.com/hakupao/agent-statusline/main/statusline.mjs`
- `https://raw.githubusercontent.com/hakupao/agent-statusline/main/install.mjs`

macOS, Linux, or Git Bash on Windows:

```sh
dir=$(mktemp -d) && cd "$dir" && for f in statusline.mjs install.mjs; do curl -fsSLO "https://raw.githubusercontent.com/hakupao/agent-statusline/main/$f" || echo "FAILED: $f"; done; ls -l
```

PowerShell:

```powershell
$dir = Join-Path $env:TEMP "agent-statusline-$(Get-Random)"; New-Item -ItemType Directory $dir | Out-Null; 'statusline.mjs','install.mjs' | ForEach-Object { Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/hakupao/agent-statusline/main/$_" -OutFile "$dir/$_" }; $dir
```

Stop if a download failed or a file is empty. Both files are short. Read them before you run them.

## 3. Install

Run `node install.mjs` in that folder. It follows `CLAUDE_CONFIG_DIR` if that is set.

| Exit code | Meaning | What to do |
|---|---|---|
| 0 | Installed or updated | Continue with step 4 |
| 1 | Error, explained in the output. Settings are unchanged | Fix the cause with the user. Do not work around it by editing `settings.json` |
| 3 | The user already has another status line | Tell them what it is and ask whether to replace it. If yes, run `node install.mjs --replace` |

## 4. Check with the user

The status line appears under the prompt after the next message. You cannot see it, so ask the user one question:

> Do the small icons in the status line look right, or do you see boxes or blanks?

If they look wrong, offer two choices:

- **Plain symbols:** run `node install.mjs --no-icons` in the same folder as before. Nothing else is needed.
- **Icons:** the user installs a [Nerd Font](https://www.nerdfonts.com) and selects it in their terminal.

If nothing appears at all:

- The folder must be trusted in Claude Code. Until then the status line stays blank.
- `disableAllHooks` in the settings also turns the status line off.
- A `statusLine` in the project's own `.claude/settings.json` or `.claude/settings.local.json` wins over the user's.
- `claude --debug` logs errors from the script.

## 5. Finish

Tell the user, briefly:

- What was installed and where the backup is. The installer printed both paths.
- `ctx` counts towards auto-compact, so it can be higher than the share of the full context window.
- To change colours or segments, they can just ask you. Everything is in `statusline.mjs` in their Claude Code config folder.
- To update, they paste the same sentence again. If they edited the script, their version is kept as `statusline.mjs.bak`.
- To switch icons or uninstall later, they can ask you, or run the `statusline-install.mjs` command that the installer printed, with `--icons`, `--no-icons` or `--uninstall`. Uninstalling brings the previous status line back.

Then delete the temporary folder.
