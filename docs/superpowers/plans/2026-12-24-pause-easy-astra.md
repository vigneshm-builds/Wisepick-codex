# Pause Easy Astra Tasks Implementation Plan

**Goal:** judge only typed messages, and pause easy first messages on Astra once.
**Spec:** docs/superpowers/specs/2026-12-24-pause-easy-astra-design.md
**Constraints:** Windows; no new dependencies; any error lets the message through; passwords are never logged; texts in very simple words.
**Test command:** `node tests/run-tests.mjs` (all must pass).

## Review focus (each has a test)

1. A program nobody watches is paused and hangs.
2. "Send it again" is paused again, in the same chat or a new one.
3. A hard task, "use Astra" or a big job that moves by itself is paused.
4. Luna fails and the message is stopped.
5. A password in a paused message ends up in the log or state file.

## Tasks (test first, see it fail, build, see it pass)

- [x] **1. Typed messages only.** `server/prompt-hook.mjs`, `look()`: return null when `transcript_path === null` or the chat file names another program.
- [x] **2. The pause.** `server/prompt-hook.mjs`: after the judge, return `{ decision: 'block', reason }`; remember it in `guard.json` as `first:<chat>` and `text:<hash>`. `core.mjs`: setting `pause`, default true.
- [x] **3. Switch and guides.** `server.mjs`, `ui/panel.html`, README, START HERE, SKILL.md, `latest.json`, version 2.2.0.
- [x] **4. Real checks.** Codex with a throwaway folder for both kinds of program, then one real run each for the pause and for sending again.
