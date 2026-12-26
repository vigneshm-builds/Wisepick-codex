## WisePick
- Cost is mostly steps x chat size: every tool call re-sends this whole chat. Combine commands into one call, and never poll. Wait once with a long timeout (`yield_time_ms` 60000 in code mode).
- Whole file over about 200 lines, or a long log: call `smart_read` (Luna reads it and returns notes with line numbers) instead of printing it. For a few known lines, read those lines directly.
- Notes can be wrong. Open the exact lines before editing or relying on a detail.
- In code mode, print a command's `output`, not the whole result object. Add `exit_code` if it is not 0, and `session_id` if it is still running. Read the part you need, not several whole files at once.
- Command likely to print a lot: send its output to a file, then `smart_read` that file.
