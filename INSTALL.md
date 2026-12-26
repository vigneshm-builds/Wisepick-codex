# Install WisePick from a Codex chat

This page is written for Codex. The person gave you this repository's link and asked you to install it.

WisePick is for Codex in the ChatGPT desktop app on **Windows**. On any other system, say so and stop.

## 1. Say what will happen

Tell the person in a few short lines, before you run anything:

- WisePick adds a plugin, four helpers, and a short section in their general `AGENTS.md`. A backup of every changed file is kept.
- It is a student project and is not made by OpenAI. They can read `setup.mjs` first.
- The app will ask them to allow one command, because it downloads files and writes to their `.codex` folder, which is outside the project.

## 2. Run this one command

**Already installed?** If `.codex\config.toml` has the line `[plugins."wisepick@wisepick-local"]`, do not run the command. (A leftover `wisepick-app` or `wisepick-data` folder without that line is fine: go on.) The running app holds the old files. Tell the person to quit the ChatGPT app and use the new zip, as [README.md](README.md#install) says.

Ask for permission to run it outside the sandbox. It downloads WisePick, installs it, and deletes the download.

```powershell
$ErrorActionPreference='Stop'; $d=Join-Path $env:TEMP ('wisepick-'+[guid]::NewGuid().ToString('N')); New-Item -ItemType Directory $d | Out-Null; try { [Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing 'https://github.com/vigneshm-builds/Wisepick-codex/archive/refs/heads/main.zip' -OutFile "$d\w.zip"; Expand-Archive "$d\w.zip" $d; $s=(Get-ChildItem $d -Directory | Select-Object -First 1).FullName; $env:WISEPICK_NO_PAUSE='1'; & "$s\Install WisePick.cmd"; $code=$LASTEXITCODE } finally { Remove-Item -Recurse -Force $d }; exit $code
```

It worked only if the exit code is 0 and it printed "Installed." If not, show the person the line that says why, and stop. If they do not allow the command, point them to the zip steps in [README.md](README.md#install).

## 3. Show the last steps, word for word

The installer prints three steps that only the person can do: restart the app, trust the hook, and open the panel. Copy them into your answer as a numbered list.

- **Do not trust the hook for them**, and do not write a trust entry into `config.toml`. Codex asks for this so that a person looks at what will run.
- Do not restart or close the app yourself. It would end this chat.
- The panel cannot open in this chat, because Codex loads a new plugin only after the restart. Codex is asked to open it with the first message after the hook is trusted. The last printed line says where to find it if it does not appear.
