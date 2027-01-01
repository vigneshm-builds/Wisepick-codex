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

**Helpers.** Only if AGENTS.md has a "WisePick helpers" section, because the person can switch them off. Hand over work of about ten or more steps: clear, low-risk work to `basic_worker` (Sol, Medium), ordinary building work to `sol_worker` (Sol, High) if you are Luna, wide searches across many files to `scout` (Luna). If you are Astra, lead ordinary building work yourself, and hand over only routine parts that stand on their own. If you are Sol, try hard jobs yourself first, and ask `deep_thinker` (Astra) once only when you are stuck. Do small jobs yourself, because handing them over costs more, and check a helper's result before saying the work is done.

**Skills.** Call `offer_skill` once with a skill's id only after the person asked for that skill. It asks them for a final yes. Never offer or install one by yourself.

**Panel.** When the person asks to see savings or how this works, call `open_wisepick`. If they cannot see it: Show tabs (top right), the three dots next to "Open", then WisePick.

**Model.** WisePick does not move the model picker under the message box. A helper on the right model does the job instead. The person can turn this off in the panel: Settings > Switch the model for me. WisePick does not stop messages. A person who wants a stop before costly ones switches on Settings > Ask me before costly messages.

**Lesson.** A "WisePick lesson" note asks you to end your answer with "Learn from this". Do the job first, and use only what you really found. The switch is Settings > Teach me at the end of an answer.
