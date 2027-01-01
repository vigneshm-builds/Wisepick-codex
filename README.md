# WisePick for Codex

**A friendly guide for people new to Codex: it helps you pick the right model and skills, and teaches you as you go.**

A free add-on for Codex in the ChatGPT desktop app on **Windows**. It is a student project and is **not made by OpenAI**.

<p>
<img src="docs/today.png" width="32%" alt="The Today tab: how clearly you ask, your limits, and the chats that used the most">
<img src="docs/explore.png" width="32%" alt="The Explore tab: short cards that explain Codex">
<img src="docs/skills.png" width="32%" alt="The Skills tab: 64 skills sorted by goal">
</p>

## Is it for you?

- **You are new to Codex:** yes, that is who it is made for. It explains things in simple words while Codex does your work. We read the lessons in our tests and fixed what was wrong, but nobody has measured yet how much people learn from them.
- **You often work on Astra:** Astra leads your big jobs, and Sol helps with routine parts such as tests. In our two comparisons that was clearly faster than giving the whole job to Sol (5 minutes instead of 12 and 8), and it cost more ($1.13 instead of $0.94, and $1.33 instead of $0.72). To save your limit, start on Sol.
- **You already start on Sol:** do not expect it to save anything. The lessons and extra checks can even cost a little more.
- **You want better code:** sometimes. Its rule to try things out before saying "done" found a problem that Sol had missed in one test project. On most ordinary small jobs we saw no difference. Always look at the result yourself.
- **You know Codex well:** you probably do not need it.

The biggest saving works without WisePick: start your chats on Sol, and use Astra only when Sol is stuck. We made and tested all of this ourselves, with one to four runs per job. [What we measured](#does-it-save-anything-what-we-measured)

## What it does

**It teaches you while Codex works**
- **It never holds your work back.** Write "fix this payment issue" and Codex fixes it. You do not have to know the right words first.
- **The end of the answer teaches you.** Codex adds "Learn from this" with one big idea that the job used, such as a database, state or an API. It explains it in everyday words, compared with something from daily life, and shows where your job used it. The first lesson also says how to try it yourself and one detail that helps next time. This full lesson comes once per chat and at most three times a day. After every other job you get the big idea in two or three sentences. WisePick remembers which ideas came up, so you keep meeting new ones. Questions, "yes", "continue" and tiny changes get none. It needs no extra model call, only a few more lines in the answer.
- **Clear answers with options.** Codex uses plain words, starts with the result, and says how to see it and what it did not check. When a choice is yours, for example because it costs money or is hard to undo, it gives two or three options, what each means for you, and which one it recommends. You can switch this off.
- **The Today tab shows how you ask.** Four things help Codex guess less: what should happen, where it is, what must not change, and how to check it.
- **44 short cards** explain models, commands, plugins, MCP, hooks, reading errors, choosing between options, putting a project online and more, each with an example.
- **Tips at the right moment.** Up to three per chat, about what is happening right then. One exception: if your message seems to hold a password or key, it warns you every time.

**It helps you waste less of your limit**
- **Lets another model help.** The model under your message stays the same, but Codex can give a job to another one. On Sol, a hard job stays with Sol, which calls Astra only if it gets stuck, or at once if you say that earlier fixes failed. On Astra, Astra leads a big job itself and Sol only takes routine parts, such as tests. A lot of plain, simple work still goes to Sol. If you write "use Astra", "do it yourself" or "do not delegate", that counts. Each runs with the right effort, in the same chat, and a line always tells you. So you can start every chat on Sol.
- **Tells you what was costly.** When Sol could have done an easy job on Astra, or when a big old chat probably had to be re-read at full price, a line says so with an estimate. Send `WisePick summary` in an old chat, and Luna sums it up so that you can go on in a new one.
- **Makes your message clearer, if you want that.** Switch on "Make my message clearer". You press Enter once, and your message goes out at once. Codex gets a clearer version along with your own words, which always count. When something important is missing, such as what you see when it goes wrong, Codex first looks in your project and asks you in the chat only when it cannot find it. For a big new thing, it is also asked to try its own work and to say what it did not check. Do you want to see the clearer version first? Switch on "Show it to me before it is sent" too.
- **Asks first, if you want that.** Switch on "Ask me before costly messages", and WisePick stops those two once before they run.
- **Tidies up very long chats.** Codex sends the whole chat again with every step, so a huge chat gets expensive. This lets Codex sum it up after a finished answer, from about 250,000 tokens on Sol and 137,000 on Astra. Shortly before that, Codex notes what is done, decided and next. It is on from the start and changes one line in Codex's `config.toml`; your own compact limit is left alone. Small details can get lost. Short chats are not touched; long project chats often get there, above all on Astra. You can switch it off in Settings.
- **Can start new chats on Medium effort.** One switch in Settings. It changes one line in Codex's `config.toml`, and switching it off or uninstalling puts your old effort back. Quit and open the app again to see it. A chat that is open keeps its effort: Codex gives no mod a way to change that. When a chat starts with a hard job, WisePick suggests High.
- **Prints less.** Codex is asked to combine commands, print only what it needs, and read only the part of a file it needs.
- **Lets a small model read.** Luna reads big files and gives your main model short notes with line numbers.

**It guides the work**
- **Offers three starter skills, once.** After your first message you can add a small set with one yes: Frontend Design (Anthropic), Web Design Guidelines (Vercel) and Wait What (Matt Pocock), which explains the last answer again in simple words. If you already have a design skill, it leaves Frontend Design out. "Not now" ends it.
- **Uses the right skill by itself.** When a skill you already have clearly fits the job, Codex is asked to use it, and a line in the chat says which one. For example Taste for a new website, Impeccable for a screen in your app, HyperFrames for a video. To save your limit it is one skill per job, once per chat, and none for small fixes. Write "no skills", or name the skill you want, and that counts. In a later message it only spots clear words, so it can miss a job, above all in a very long message. Do not expect better work every time: Codex often opens a skill by itself too, and in two design jobs the pages looked about equally good, for about the same usage. You can switch this off.
- **Offers a skill when one fits.** 64 reviewed skills, such as Taste for page design or HyperFrames for video. It never adds one by itself: its message gives you a short sentence to send if you want the skill, and Codex then asks for a final yes. If you already have a skill that asks many questions or uses a lot, it only tells you about it, at most once a day for each skill.
- **Shows you three more ways to save tokens.** RTK, Ponytail and Caveman are well-known tools by other people. The Skills tab says what each one changes, gives you a message that lets Codex install it step by step, and shows how to undo it. WisePick has not checked their files and never installs them itself.
- **Answers "what skills do I need?"** Ask that in any project, and Codex picks at most three from a short list and says why. Ask "what skills do I have?" and it lists yours.
- **Gives Codex six good habits.** Plan first, small changes, tests, save points, no passwords in code, and proof before it says done. A project's own `AGENTS.md` wins.
- **Tells Codex what your project already has.** The first message of a chat brings a short list of the functions in your project, so Codex uses them again instead of writing new ones. It costs about 400 tokens.

Every part has its own switch in the panel, under Settings.

## Install

You need Windows and the ChatGPT app from the Microsoft Store, signed in, with Codex opened once.

### The easy way: ask Codex

Paste this into a new Codex chat:

```text
Install WisePick for me from https://github.com/vigneshm-builds/Wisepick-codex and follow its INSTALL.md
```

Codex asks you to allow one command. Then it shows you three short steps that only you can do: restart the app, trust the hook, and open the panel. With your first message after that, Codex is asked to open the panel for you. This is for a first install. To update, see below.

### With the zip

1. Download `wisepick-for-codex.zip` from [the latest release](https://github.com/vigneshm-builds/Wisepick-codex/releases/latest) and unzip all of it.
2. Double-click **Install WisePick**. Windows may warn you, because the file is not signed. You can read what it does in [`setup.mjs`](setup.mjs) first.
3. Quit the ChatGPT app completely, also from the icon near the clock, and open it again.
4. Go to **Settings > Hooks > WisePick**, read the hook, and click **Trust**. Without this there is no advice.
5. Start a new Codex chat and type: Open the WisePick panel. If the Today tab does not ask you to trust the hook, WisePick is working. It stays quiet when it has nothing useful to say.

**To open the panel:** in a chat, click **Show tabs** (top right), then the **three dots** next to "Open", then **WisePick**. If another tab is already open there, click **+** first.

**To update:** open the WisePick panel and click **Update now** when it says that a new version is out. Or click **Always update by itself** once: WisePick then installs new versions on its own and says so in the chat first. Either way, one click stays yours: **Settings > Hooks > WisePick > Trust**. Codex keeps WisePick off until then. That is its own safety rule, and WisePick does not get around it. Your progress and settings stay.

WisePick takes updates only from the releases of this GitHub page and checks that the file is complete. That cannot help if somebody breaks into this GitHub account, so updating by itself is off until you choose it. From version 2.10.0 or older, update once more with the zip: quit the ChatGPT app first.

**To remove it:** open the folder `%USERPROFILE%\.codex\wisepick-app` and double-click **Uninstall WisePick**. Skills you added stay, unless you remove them in the panel first.

## What happens with your data

There is no WisePick server, no account and no tracking.

| What | Where it goes |
|---|---|
| The first message of each chat, if it is longer than 40 characters. On Sol this is skipped when the message is clear or a general question. On any model it is skipped when you say who should do the job. If you switch on checking every message, later ones go too | To Luna, an OpenAI model, through your own ChatGPT account. It takes about 5 seconds and uses a little of your limit. A message that seems to hold a password or key is not sent |
| If you switch on "Make my message clearer": the first message of a chat, and later ones that report a problem | Also to Luna, which takes about 5 seconds. A message that seems to hold a password or key is not sent. With "Show it to me before it is sent", your message is also kept in a file on your computer while WisePick waits for your answer. It is deleted when you answer or switch this off, or after a week, the next time you send something |
| Big files Codex asks about, and a chat when you ask for a summary | Also to Luna, in the same way. What looks like a password or key is replaced by [hidden] first |
| Your progress, settings, notes and log | They stay on your computer, in `.codex\wisepick-data`. Notes can quote your files |
| Once a day while Codex is open: "what is the newest version?" You can switch this off | To GitHub. Like opening any web page, it shows GitHub your internet address, and nothing about you or your work |
| A new version of WisePick, after your click or if you chose "Install new versions by itself" | Downloaded from this GitHub page |
| A skill you said yes to | Downloaded from GitHub, or from its public copy, jsDelivr |

Files that look like passwords or keys (`.env`, `auth.json`, `*.pem` and similar) are never read. In other files and chats, WisePick hides what clearly looks like a password or key in what it reads, but Codex can still open a file itself, and it cannot notice every one.

## The skills

Each skill has at least 10,000 stars on GitHub or comes from the maker of the tool. Each is fixed to one reviewed version, and every file is checked against its fingerprint before it is saved. Ten need extra programs, and say so first.

### How much of your limit they use

Each skill was read and rated: 4 use a lot, 23 use more than a normal request, and 37 are light. You see the rating and the reason before you add one. Helpers and repeated rounds cost the most, not the length of the skill. The ratings come from reading the skills, not from measuring each one.

The full [Superpowers](https://github.com/obra/superpowers) plugin is not in the list. It works carefully, but it can start a new helper for every task and another to review it. If you ask Codex to install it, Codex first tells you this and asks what you want. WisePick cannot see an install from the app's Plugins page. Two small parts of Superpowers are in the list, and both are light.

### Building something real: Matt Pocock's steps

Matt Pocock's skills take you from an idea to finished code. In the panel: **Skills > Matt Pocock's way, step by step**. To start one, type `$` in the message box and pick its name.

| Step | Skill | What happens |
|---|---|---|
| 1, once per project | `$setup-matt-pocock-skills` | Codex asks where to keep your tickets. Pick local files if you do not use GitHub Issues |
| 2 | `$grill-with-docs` | Codex asks about every gap in your idea and writes down what you decide |
| 3 | `$to-spec` | Your talk becomes one clear page |
| 4 | `$to-tickets` | The page becomes small tickets, in order |
| 5, a new chat each time | `$implement` | Codex builds one ticket, tests it, reviews it and commits it |

Stay in one chat for steps 2 to 4, then start a new chat for each ticket. Small chats cost less. For a small change, skip all of this and just ask. Not sure where you are? Use `$ask-matt`.

Reviewed does not mean risk-free. A skill gives Codex instructions, so look at its page if you are unsure. The skills belong to their makers: see [CREDITS.md](CREDITS.md).

## Does it save anything? What we measured

**Short answer:** mostly by getting you to start on Sol. If you stay on Astra, version 2.15 is made for speed and not for the lowest cost. If you already start on Sol, no.

Three small practice jobs on 24 December 2026, in real Codex, at list prices. Every run gave a correct result. Only 1 to 4 runs each, so read them as a rough guide.

| Job | Astra, High | Sol, High | Sol with Astra's help |
|---|---|---|---|
| Change a heading and keep the tests passing | $0.22 | $0.07 | not used |
| Find the cause of an outage in a 440 KB log | $0.22 | $0.07 | not used |
| Fix a bug where two people buy the last ticket | $0.39 | $0.10 to $0.15 | $0.44 to $0.52 |

- **Picking Sol saves the most**, about 70% on these jobs. That is why WisePick tells you to start on Sol.
- **If you already start on Sol, WisePick saved nothing on these jobs**, not even on the big log, because Sol searched it well by itself. Each first message costs well under a cent extra for the check.
- **Lower effort made no clear difference on the easy job**: $0.06 on Light, $0.07 on Medium, $0.04 to $0.07 on High.
- **Bringing in Astra costs more, not less.** On this one job Sol did not need it, so since 2.3.0 Sol tries hard jobs first. One job is not proof for all hard jobs, so Astra is still there when Sol gets stuck. To rule Astra out, add "do it yourself, without helpers" to your message.
- WisePick's short rules in `AGENTS.md` stayed on in every run, so these are not perfectly clean "without WisePick" numbers.
- **Old, big chats are the other big saving.** One real chat of 195,000 tokens would have cost about $1.56 just to open again on Astra. WisePick 2.4 stopped it first. Now it does that only if you switch on "Ask me before costly messages".

**One real project.** On 26 December 2026 we gave the same request to a real React app with about 55 code files: "music test also forgets everything when i refresh fix it". Then we refreshed the page five times. One or two runs each. The price of Codex's own approval checks is not included.

| Who did it | Cost | Time | After five refreshes |
|---|---|---|---|
| Sol, Medium, with our older, shorter "Proof" rule | $0.24 | 5 min | Answers kept, but every refresh counted as leaving the test, and by the fourth the test was gone |
| Sol, Medium, with the new "Proof" rule | $0.32 and $0.38 | 6 and 7 min | All fine |
| Astra, High, giving the job to Sol, with the new rule | $1.01 and $0.90 | 15 and 14 min | The first was fine. The second saw the problem and left it in |
| The same, with the stronger rule in 2.5.2 | $1.26, and $0.86 until it was cut off | 20 min, and 12 min until it was cut off | All fine |
| The same, with version 2.6.0 | $1.15 | 15 min | All fine |
| The same, with version 2.6.1 | $0.99 | 13 min | All fine |
| Astra, High, with a Sol helper for one small part | $1.90 | 9 min | All fine |

- **The new "Proof" rule**, one of WisePick's six short rules, says: before Codex says it is done, it does on the screen what a person would do, three times in a row. Here it cost 9 to 14 cents more and found a problem that Sol had missed. We wrote it after seeing this miss, and it is no guarantee: in one of four runs Codex saw the problem, tested around it and left it in. Since then the rule also says to fix what goes wrong there. We tried that wording twice: both times Codex found the same problem and fixed it. Our usage limit cut off the first run just before its final answer, so we checked that result ourselves and do not know its full cost. Two runs are not proof that it always works. Version 2.6 asks for three times only where it matters, such as saving, reloading, logging in and paying, and for one look after a change of text. We ran 2.6.0 and 2.6.1 once each on the same request. Both times Sol found the same problem in the browser and fixed it. In 2.6.1 the final answer also named both causes and what was not checked, which 2.6.0 had left out. The look after a change of text was not measured.
- **Giving the job to Sol** made a job started on Astra a third to a half cheaper, but it took 13 to 20 minutes instead of 9. Starting on Sol is still much cheaper. In the $1.26 and $1.15 runs, a check file from an earlier run was still in the folder. It did not mention the problem, but it saved some work, so those two costs may be a little too low.
- **Since 2.15.0 Astra leads big jobs, because the wait was too long.** On 1 January 2027 we ran two jobs in that project, both started on Astra High. One run each, so read them as a rough guide. We checked all four results in a browser, and all were fine:

| Job | Whole job to Sol (before) | Astra leads, Sol helps (now) |
|---|---|---|
| The same refresh bug | 12 min, $0.94 | 5 min, $1.13 |
| A lesson history page | 8 min, $0.72 | 5 min, $1.33 |

To check your own use: the Today tab shows today's tokens for each model and your most costly chats.

## What it cannot do

- It does not move the model picker under your message box. The check that runs when you send a message has no way to do that. Instead, it gives the job to a helper that runs on the right model and effort. Your chat's own model still reads the request and checks the result, so picking the right model yourself saves the most.
- It cannot move a small job from Astra to Sol for you. Handing it over would cost more: in one small practice project, $0.37 instead of $0.26 at list prices. So it tells you, and you pick Sol yourself for the next chat.
- It only looks at messages you type. Other programs that use Codex are left alone.
- It cannot promise a number for how much you save. That depends on how you work.
- The clearer message can miss something, and you do not see it before it goes unless you switch that on. That is why your own words always go along and count if the two differ, and Codex says in one line how it understood you. In a running chat, Luna sees only your new message and not what was said before.
- Luna does not see pictures or files you add to a message. If WisePick stops such a message, add them again with your answer.
- Luna can be wrong. Codex is told to open the exact lines before it edits.
- The lesson is written by Codex, so it can be wrong too. WisePick decides when to ask for one by looking for clear words in your message, so sometimes it misses a job.
- The four habits show what your messages said. They do not measure how good the results were.
- After the first message, checks happen on your computer without AI. They are instant, but they notice a hard job only by clear signs, such as "it crashes sometimes". For more, turn on **Check every message** in Settings. Each message then waits about 5 seconds.

## Something wrong, or an idea?

[Open an issue](https://github.com/vigneshm-builds/Wisepick-codex/issues/new/choose). It can take a few days to get an answer. Please never paste passwords, keys or private code there.

## For developers

No dependencies. From this folder, in PowerShell:

    node setup.mjs preview       # shows what installing would change, and changes nothing
    node setup.mjs install
    node setup.mjs check         # asks Luna one question
    node tests/run-tests.mjs     # uses no tokens, downloads a few small skills. Add 1/3, 2/3 or 3/3 to run a part
    node tools/skills.mjs check  # which skills changed since they were reviewed
    node tools/pack.mjs          # builds the zip

For a new version, change the number in `core.mjs`, `plugin.json`, `panel.html` and `latest.json`. A test checks that they agree. Setup keeps a backup of your own files that it changes: `AGENTS.md`, `config.toml`, `hooks.json` and the helper files.

## Licence

[MIT](LICENSE), by Vignesh. ChatGPT and Codex belong to OpenAI.
