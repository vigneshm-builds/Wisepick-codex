## WisePick
- Cost is mostly steps x chat size: every tool call re-sends this whole chat. Combine commands into one call, and never poll. Wait once with a long timeout (`yield_time_ms` 60000 in code mode).
- Whole file over about 200 lines, or a long log: call `smart_read` (Luna reads it and returns notes with line numbers) instead of printing it. For a few known lines, read those lines directly.
- Notes can be wrong. Open the exact lines before editing or relying on a detail.
- In code mode, print a command's `output`, not the whole result object. Add `exit_code` if it is not 0, and `session_id` if it is still running. Read the part you need, not several whole files at once.
- Command likely to print a lot: send its output to a file, then `smart_read` that file.
- Hand over whole jobs of about ten or more steps (a small job costs more to hand over than to do): clear, low-risk work to `basic_worker` (Sol, Medium), ordinary building work to `sol_worker` (Sol, High) if you are Astra or Luna, wide searches across many files to `scout` (Luna). Its steps are far cheaper than yours, but starting one takes time. If one command answers it (list, sort by size, search a word), run that command yourself.
- If you are Sol, try hard jobs yourself first. Ask `deep_thinker` (Astra) once, with what you tried, only when you are stuck: two fixes in a row failed, you cannot find the cause, or you cannot check a change that could lose data, money or access. It costs several times more than you.
- When a "WisePick:" note names a helper, use it: the person asked for automatic model choice. A direct wish such as "use Astra" or "do it yourself" wins.
- Check a helper's result yourself before saying the work is done.
