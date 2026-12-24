# WisePick for Codex

**Use less of your Codex limit, pick the right model and skills, and learn Codex as you go.**

A free add-on for Codex in the ChatGPT desktop app on **Windows**. It is a student project and is **not made by OpenAI**.

<p>
<img src="docs/today.png" width="32%" alt="The Today tab: how your model picks are going, your limits, and the chats that used the most">
<img src="docs/explore.png" width="32%" alt="The Explore tab: short cards that explain Codex">
<img src="docs/skills.png" width="32%" alt="The Skills tab: 50 skills sorted by goal">
</p>

## What it does

**It saves your limit**
- **Switches the model for you.** On Sol, a hard job gets Astra for the thinking. On Astra, a big ordinary job goes to Sol. Each runs with the right effort, in the same chat, and a line always tells you. So you can start every chat on Sol. After a few right picks of your own it goes quiet.
- **Pauses easy tasks on Astra.** When a new chat starts on Astra with an easy task, it stops once before Astra starts and tells you to pick Sol, which costs about a quarter. Send it again to stay on Astra. It never pauses hard work, a message that says "use Astra", or a very short one (under 40 characters), because those are not checked.
- **Stops costly old chats.** Before a big chat that has gone cold is re-read at full price, it pauses once, shows the cost, and gives you a summary to go on with in a new chat.
- **Prints less.** Codex is asked to combine commands, print only what it needs, and read only the part of a file it needs.
- **Lets a small model read.** Luna reads big files and gives your main model short notes with line numbers.

**It makes the work better**
- **Offers a skill when one fits.** 50 reviewed skills, such as Taste for page design or HyperFrames for video. It always asks you first.
- **Gives Codex six good habits.** Plan first, small changes, tests, save points, no passwords in code, and proof before it says done. A project's own `AGENTS.md` wins.
- **Tells Codex what your project already has.** The first message of a chat brings a short list of the functions in your project, so Codex uses them again instead of writing new ones. It costs about 400 tokens.

**It teaches you**
- **32 short cards** explain models, commands, plugins, MCP, hooks and more, each with an example.
- **Tips at the right moment.** Up to three per chat, about what is happening right then. One exception: if your message seems to hold a password or key, it always warns you.

Every part has its own switch in the panel, under Settings.

## Install

You need Windows and the ChatGPT app from the Microsoft Store, signed in, with Codex opened once.

### The easy way: ask Codex

Paste this into a new Codex chat:

```text
Install WisePick for me from https://github.com/Vignesh150606/Wisepick-codex and follow its INSTALL.md
```

Codex asks you to allow one command. Then it shows you three short steps that only you can do: restart the app, trust the hook, and open the panel. With your first message after that, Codex is asked to open the panel for you. This is for a first install. To update, use the zip.

### With the zip

1. Download `wisepick-for-codex.zip` from [the latest release](https://github.com/Vignesh150606/Wisepick-codex/releases/latest) and unzip all of it.
2. Double-click **Install WisePick**. Windows may warn you, because the file is not signed. You can read what it does in [`setup.mjs`](setup.mjs) first.
3. Quit the ChatGPT app completely, also from the icon near the clock, and open it again.
4. Go to **Settings > Hooks > WisePick**, read the hook, and click **Trust**. Without this there is no advice.
5. Start a new Codex chat and send a request of a sentence or two. A line starting with "WisePick" appears above the message box.

**To open the panel:** in a chat, click **Show tabs** (top right), then the **three dots** next to "Open", then **WisePick**. If another tab is already open there, click **+** first.

**To update:** quit the ChatGPT app, then use the new zip. Your progress and settings stay. Codex asks you to trust the hook again after each update. That is its own safety rule.

**To remove it:** open the folder `%USERPROFILE%\.codex\wisepick-app` and double-click **Uninstall WisePick**. Skills you added stay, unless you remove them in the panel first.

## What happens with your data

There is no WisePick server, no account and no tracking.

| What | Where it goes |
|---|---|
| The first message of each chat, if it is longer than 40 characters | To Luna, an OpenAI model, through your own ChatGPT account. It takes about 5 seconds and uses a little of your limit |
| Big files Codex asks about, and chats it sums up | Also to Luna, in the same way |
| Your progress, settings, notes and log | They stay on your computer, in `.codex\wisepick-data`. Notes can quote your files |
| Once a day while you use the panel: "what is the newest version?" | To GitHub. Like opening any web page, it shows GitHub your internet address, and nothing about you or your work |
| A skill you said yes to | Downloaded from GitHub, or from its public copy, jsDelivr |

Files that look like passwords or keys (`.env`, `auth.json`, `*.pem` and similar) are never read. This goes by file name, so a password inside an ordinary file is not noticed.

## The skills

Each skill has at least 10,000 stars on GitHub or comes from the maker of the tool. Each is fixed to one reviewed version, and every file is checked against its fingerprint before it is saved. Ten need extra programs, and say so first.

Reviewed does not mean risk-free. A skill gives Codex instructions, so look at its page if you are unsure. The skills belong to their makers: see [CREDITS.md](CREDITS.md).

## What it cannot do

- It does not move the model picker under your message box. The check that runs when you send a message has no way to do that. Instead, it gives the job to a helper that runs on the right model and effort. Your chat's own model still reads the request and checks the result, so picking the right model yourself saves the most.
- It cannot move a small job from Astra to Sol for you. Handing it over would cost more: in one test, $0.37 instead of $0.26 at list prices. So it pauses the first message, and you pick Sol yourself. Later messages in an Astra chat stay on Astra.
- It only looks at messages you type. Other programs that use Codex are left alone.
- It cannot promise a number for how much you save. That depends on how you work.
- Luna can be wrong. Codex is told to open the exact lines before it edits.
- After the first message, checks happen on your computer without AI. They are instant, but they bring in Astra only on clear signs, such as "it crashes sometimes". For more, turn on **Check every message** in Settings. Each message then waits about 5 seconds.

## Something wrong, or an idea?

[Open an issue](https://github.com/Vignesh150606/Wisepick-codex/issues/new/choose). It can take a few days to get an answer. Please never paste passwords, keys or private code there.

## For developers

No dependencies. From this folder, in PowerShell:

    node setup.mjs preview       # shows what installing would change, and changes nothing
    node setup.mjs install
    node setup.mjs check         # asks Luna one question
    node tests/run-tests.mjs     # uses no tokens, downloads a few small skills
    node tools/skills.mjs check  # which skills changed since they were reviewed
    node tools/pack.mjs          # builds the zip

For a new version, change the number in `core.mjs`, `plugin.json`, `panel.html` and `latest.json`. A test checks that they agree. Setup keeps a backup of every file it changes.

## Licence

[MIT](LICENSE), by Vignesh. ChatGPT and Codex belong to OpenAI.
