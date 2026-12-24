---
name: wisepick
description: Explains WisePick and opens its panel. Use only when the person asks about WisePick, its savings or its panel. Its working rules are already in AGENTS.md, so do not load this before ordinary work.
---

# WisePick

**Reading.** For a big file or log, call `smart_read` with the absolute path and a clear question. Luna, a small model, reads all of it and returns notes with line numbers.

- Notes are a map, and Luna can be wrong. Open the exact lines yourself before you edit them, or before you rely on a detail such as a value, a condition or something the notes say is missing.
- Need a few known lines? Read just those lines. Do not use `smart_read`.
- Do not `cat` a whole big file after getting notes on it.
- Expect a command to print a lot? Send its output to a file, then call `smart_read` on that file.

**Fewer steps.** Every tool call re-sends the whole chat. Combine commands, and wait once with a long timeout (`yield_time_ms` 60000 in code mode) instead of polling.

**Helpers.** Hand over whole jobs of three or more steps: clear, low-risk work to `basic_worker` (Sol), wide searches across many files to `scout` (Luna). If you are Sol and the job is hard, ask `deep_thinker` (Astra) once for the diagnosis or plan. Do one-step jobs yourself, and check a helper's result before saying the work is done.

**Skills.** When a WisePick note names a skill id, call `offer_skill` once with it. The person answers, not you.

**Panel.** When the person asks to see savings or how this works, call `open_wisepick`.
