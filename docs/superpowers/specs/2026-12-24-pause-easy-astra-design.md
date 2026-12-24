# Pause easy tasks before Astra starts (2.2.0)

Status: approved 2026-12-24.

**Why.** Nobody should spend Astra on easy work without noticing, least of all someone new to Codex.

## What changes

1. **Only messages a person typed are judged.** Other programs can use Codex too, and their requests also reach the hook. They now pass straight through: no wait, no score, no pause.
2. **Easy first messages on Astra are paused once**, before Astra reads anything. The note says why, how to use Sol, and that sending again stays on Astra.

## How a typed message is recognised

Measured with a throwaway Codex folder. The hook gets `transcript_path`. It is `null` when the chat is not saved, which is what such programs ask for; unsaved chats are skipped. Otherwise the first line of that file names the program (`originator`): the desktop app says "Codex Desktop". A name without "codex" or "chatgpt" is another program. No name at all (older Codex) still counts as a person.

## When it pauses

All of these: first message of the chat, 40 characters or longer (shorter ones are not sent to Luna, to avoid the wait), model is Astra, Luna judged it and it is not hard, no big job that WisePick already moves to Sol by itself, no wish such as "use Astra", the switch "Pause easy tasks on Astra" is on.
Sending again within 30 minutes goes through, in the same chat (also when edited) or in a new one with the same text. That message is not judged again.

## Approaches

- **Pause first (picked).** Saves nearly all of Astra's cost. The message is sent twice.
- Tip only (2.1.0). No interruption, but the cost is already spent.
- Astra hands small jobs to Sol. Measured dearer: $0.37 instead of $0.26.

## Not in this version

Moving the model picker (hooks have no way to), pausing later messages, pausing other models.
