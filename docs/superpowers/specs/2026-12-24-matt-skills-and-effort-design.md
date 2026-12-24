# 2.3.0: Matt Pocock's workflow, skill suggestions, and effort advice that works

## Why

Measured on 2.2.0 before any change:

- Starting on Sol, the model choice for a first message was right 10 times out of 10. All four hard jobs went to Astra.
- Effort advice never appeared. The hook read the effort only from chats that already had an answer in them, so on a first message, the only one Luna judges, it was unknown.
- Later hard messages were noticed 1 time in 4.
- "what skills we might need for this" got no reply from WisePick.
- Once a skill was installed, WisePick never mentioned it again.

## What changes

1. **Effort.** Read model and effort from the newest `turn_context` line. Codex writes it before the hook runs, also for a first message.
2. **Later hard messages.** More clear signs in the free check: charged twice, many people at once, moving data without losing it, designing payments or permissions, a bug that came back after a fix. No extra Luna calls: the person chose first message only.
3. **Matt Pocock's workflow.** 14 more of his skills, in a group of their own, in the order he uses them. All of his skills are pinned to one version. A skill that calls another brings it along.
4. **Suggestions.** Clear signs in a message point to one skill, on any message, for free.
   - Installed: one line tells the person which skill to try and how to start it.
   - Not installed: WisePick's line gives the person a sentence to send. Codex offers the skill only after that. (Seen in the real app: with "Approve for me", Codex's reviewer stops an offer that the person did not ask for.) At most once a week per skill.
   - At most once a day per skill.
5. **"What skills do I need?"** Codex gets WisePick's reviewed list and picks at most three that fit the project.
6. **Sol first** (the person's choice after the measurements: Sol alone $0.10 to $0.15, with Astra's help $0.44 to $0.52, all correct). A hard job stays on Sol. Sol asks Astra once, only when it is stuck. If the message says that several fixes already failed, Astra comes in at once.

## Left out

- `grill-me`: only starts `grilling`, which is already here.
- `wizard`: writes bash scripts, and WisePick is for Windows.
- His in-progress, misc and deprecated skills.
- Moving the model picker or the effort slider: Codex gives add-ons no way to do that.
