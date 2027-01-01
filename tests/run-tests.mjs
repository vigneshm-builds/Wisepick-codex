// They use a temp folder and a stand-in for Luna: no tokens, and your real Codex is not touched. Three of them download small skills from GitHub.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'wisepick-test-'));
process.env.WISEPICK_DATA = path.join(T, 'data');
process.env.CODEX_HOME = path.join(T, 'codex'); fs.mkdirSync(process.env.CODEX_HOME); // never the real one
const c = await import('../plugins/wisepick/server/core.mjs');
fs.mkdirSync(process.env.WISEPICK_DATA, { recursive: true }); fs.writeFileSync(path.join(process.env.WISEPICK_DATA, 'coach.json'), '{"hello":1,"starter":"no"}'); // the welcome and the starter skills have their own tests
fs.writeFileSync(path.join(process.env.WISEPICK_DATA, 'settings.json'), JSON.stringify({ lessonEvery: false, clear: false })); // both have their own tests, and would add text to every other one
const SERVER = path.resolve(import.meta.dirname, '../plugins/wisepick/server');
const file = (n, t) => { const p = path.join(T, n); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); return p; };
const big = Array.from({ length: 600 }, (_, i) => i === 299 ? 'ERROR payment failed: card_declined' : `line ${i + 1} all good here, nothing to see`).join('\n');
const m2 = await import('../plugins/wisepick/server/chat.mjs');
const sk0 = await import('../plugins/wisepick/server/skills.mjs');
const cfg = await import('../plugins/wisepick/server/config.mjs');
const h = await import('../plugins/wisepick/server/prompt-hook.mjs');
const chat = (name, { ctx, at, model = 'gpt-6.3-astra', source = 'vscode', compacted }) => {
  const L = (type, payload, t = at) => JSON.stringify({ timestamp: new Date(t).toISOString(), type, payload });
  return file(name, [L('session_meta', { id: name, source }), L('turn_context', { model, effort: 'high' }), L('event_msg', { type: 'user_message', message: 'build the map' }), L('response_item', { type: 'function_call_output', output: 'TOOLNOISE' }), L('event_msg', { type: 'agent_message', message: 'done' }),
    L('event_msg', { type: 'token_count', info: { last_token_usage: { input_tokens: ctx, output_tokens: 0 } } }), ...(compacted ? [L('compacted', { message: '' })] : [])].join('\n') + '\n');
};
const newChat = (name, originator) => file(name, JSON.stringify({ type: 'session_meta', payload: { id: name, originator, source: 'vscode' } }) + '\n'); // what Codex has saved when the first message arrives
let asked = [];
const ask = async (q, body) => { asked.push({ q, body }); return { text: 'L300 card_declined', luna: { in: 9000, cached: 3000, out: 40 } }; };
const tests = {
  async 'big file: Luna gets every numbered line, Codex gets notes'() {
    const r = await c.smartRead({ path: file('a.log', big), question: 'why?' }, { ask });
    assert.equal(r.mode, 'notes'); assert.match(asked[0].body, /^300\tERROR payment failed/m); assert.match(r.text, /can be wrong/); assert.ok(r.text.length < big.length / 10);
  },
  async 'same file and question: notes reused without Luna'() { const k = asked.length; assert.equal((await c.smartRead({ path: path.join(T, 'a.log'), question: 'why?' }, { ask })).mode, 'reused'); assert.equal(asked.length, k); },
  async 'changed file: read again'() { const k = asked.length; file('a.log', big + '\nnew'); await c.smartRead({ path: path.join(T, 'a.log'), question: 'why?' }, { ask }); assert.equal(asked.length, k + 1); },
  async 'small and instruction files come back word for word'() { const k = asked.length; for (const p of [file('s.txt', 'hi there'), file('AGENTS.md', big)]) { const r = await c.smartRead({ path: p, question: 'x' }, { ask }); assert.equal(r.mode, 'exact'); } assert.equal(asked.length, k); },
  async 'password and key files are refused, also through a link'() {
    for (const n of ['.env', '.env.local', 'auth.json', 'x/.ssh/config', 'server.pem', 'id_rsa']) await assert.rejects(c.smartRead({ path: file(n, big), question: 'x' }, { ask }), /passwords or keys/);
    const d = path.join(T, 'link'); fs.mkdirSync(path.join(T, 'real/.ssh'), { recursive: true }); file('real/.ssh/notes.txt', big); fs.symlinkSync(path.join(T, 'real/.ssh'), d, 'junction');
    await assert.rejects(c.smartRead({ path: path.join(d, 'notes.txt'), question: 'x' }, { ask }), /passwords or keys/);
    assert.equal((await c.smartRead({ path: file('.env.example', 'A=1'), question: 'x' }, { ask })).mode, 'exact');
  },
  async 'relative, network, missing and binary files are refused'() {
    await assert.rejects(c.smartRead({ path: 'a.log' }, { ask }), /absolute/); await assert.rejects(c.smartRead({ path: '\\\\host\\share\\a' }, { ask }), /Network/);
    await assert.rejects(c.smartRead({ path: path.join(T, 'nope') }, { ask }), /not found/); await assert.rejects(c.smartRead({ path: file('b.bin', Buffer.from([1, 0, 2])) }, { ask }), /not a text/);
  },
  async 'PowerShell UTF-16 files are read'() { const k = asked.length; await c.smartRead({ path: file('u.log', Buffer.concat([Buffer.from([255, 254]), Buffer.from(big, 'utf16le')])), question: 'x' }, { ask }); assert.match(asked[k].body, /ERROR payment failed/); },
  async 'Luna fails: error lines survive, and the log says failed'() {
    const r = await c.smartRead({ path: file('f.log', big), question: 'x' }, { ask: async () => { throw new Error('limit reached'); } });
    assert.equal(r.mode, 'fallback'); assert.match(r.text, /card_declined/); assert.equal(c.activity().items[0].status, 'failed');
  },
  async 'very big file: split, and the notes say what was not read'() { const k = asked.length; const r = await c.smartRead({ path: file('h.log', Array(40000).fill('x'.repeat(40)).join('\n')), question: 'x' }, { ask }); assert.equal(asked.length - k, 3); assert.match(r.text, /read only lines 1-\d+/); },
  async 'switch off: nothing is sent'() { c.saveSettings({ reader: false }); const k = asked.length; assert.equal((await c.smartRead({ path: path.join(T, 'f.log'), question: 'new' }, { ask })).mode, 'off'); assert.equal(asked.length, k); c.saveSettings({ reader: true }); },
  async 'totals add up'() { const a = c.activity(), d = a.items.filter(i => i.status === 'done'); assert.equal(a.totals.before, d.reduce((s, i) => s + i.before, 0)); assert.equal(a.totals.reads, d.length); assert.ok(a.totals.lunaUsd > 0); },
  async 'model totals: helper copies and repeated counts are not counted twice'() {
    const now = new Date(), iso = ms => new Date(now.getTime() + ms).toISOString(), root = path.join(T, 'sessions');
    const dir = path.join(root, String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')); fs.mkdirSync(dir, { recursive: true });
    const L = (type, payload, at) => JSON.stringify({ timestamp: iso(at), type, payload });
    const tc = (n, total, at) => L('event_msg', { type: 'token_count', info: { total_token_usage: { input_tokens: total }, last_token_usage: { input_tokens: n, cached_input_tokens: 0, output_tokens: 1 } } }, at);
    const helper = { type: 'x', timestamp: iso(-5), agent_role: 'basic_worker', source: { subagent: { thread_spawn: { agent_role: 'basic_worker' } } } };
    fs.writeFileSync(path.join(dir, 'a.jsonl'), [L('session_meta', { source: 'vscode', timestamp: iso(-50) }, -50), L('turn_context', { model: 'gpt-6.3-astra' }, -49), tc(100, 100, -40), tc(100, 100, -39), tc(50, 150, -30)].join('\n') + '\n');
    fs.writeFileSync(path.join(dir, 'b.jsonl'), [L('session_meta', helper, -5), L('session_meta', { source: 'vscode', timestamp: iso(-50) }, -50), L('turn_context', { model: 'gpt-6.3-astra' }, -49), tc(100, 100, -40), L('turn_context', { model: 'gpt-6.2-sol' }, -4), tc(7, 7, -3)].join('\n') + '\n');
    const rows = c.usageToday(root, now).rows; assert.deepEqual(rows.map(r => [r.model, r.role, r.in, r.steps]), [['gpt-6.3-astra', 'main', 150, 2], ['gpt-6.2-sol', 'basic_worker', 7, 1]]);
    const old = path.join(root, '2020', '01', '01'); fs.mkdirSync(old, { recursive: true }); const pad = 'x'.repeat(9000);
    fs.writeFileSync(path.join(old, 'o.jsonl'), [L('session_meta', { id: 'old', source: 'vscode' }, -9e8), L('turn_context', { model: 'gpt-6.2-sol' }, -9e8), tc(5000, 5000, -9e8), ...Array.from({ length: 2000 }, () => L('response_item', { pad }, -8e8)), L('turn_context', { model: 'gpt-6.3-astra' }, -20), tc(900, 9000, -10)].join('\n') + '\n');
    const o = c.usageToday(root, now).chats.find(x => x.id === 'old'); assert.equal(o.ctx, 901); assert.equal(o.model, 'gpt-6.3-astra'); fs.rmSync(path.join(old, 'o.jsonl'));
    const chats = c.usageToday(root, now).chats; assert.equal(chats.length, 1); assert.equal(chats[0].ctx, 51); assert.ok(chats[0].usd > 0);
    assert.equal(c.usageToday(root, now).rows[0].in, 150);
  },
  async 'server speaks the protocol and offers the panel'() {
    const p = spawn(process.execPath, [path.join(SERVER, 'server.mjs')], { env: process.env }); let out = ''; p.stdout.on('data', d => { out += d; });
    const msgs = [['initialize', { protocolVersion: '2025-06-18' }], ['tools/list'], ['resources/read', { uri: 'ui://wisepick/panel-v3.html' }], ['tools/call', { name: 'open_wisepick', arguments: {} }], ['tools/call', { name: 'smart_read', arguments: { path: 'rel', question: 'x' } }], ['nope'], ['tools/call', { name: 'wisepick_data', arguments: {} }]];
    msgs.forEach(([method, params], i) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i, method, params }) + '\n'));
    for (let i = 0; i < 100 && out.trim().split('\n').length < msgs.length; i++) await new Promise(r => setTimeout(r, 50));
    p.stdin.end(); const r = Object.fromEntries(out.trim().split('\n').map(l => { const m = JSON.parse(l); return [m.id, m]; }));
    assert.equal(r[1].result.tools.length, 9); assert.deepEqual(r[1].result.tools.find(t => t.name === 'wisepick_update')._meta.ui.visibility, ['app']); // the model cannot start an update assert.deepEqual(r[1].result.tools.find(t => t.name === 'open_wisepick')._meta['openai/ui'].entrypoints.map(e => e.type), ['thread', 'global']);
    assert.match(r[2].result.contents[0].text, /<title>WisePick/); assert.equal(r[3].result.structuredContent, undefined); assert.ok(JSON.stringify(r[3]).length < 600); assert.ok(r[6].result.structuredContent.totals.reads); assert.equal(r[4].result.isError, true); assert.equal(r[5].error.code, -32601);
  },
  async 'old chats: a big cold one goes through and only the cost is told; with "ask me first" it stops once, without asking Luna'() {
    const at = Date.now(), f = chat('big.jsonl', { ctx: 150_000, at }), e = { session_id: 's1', transcript_path: f, model: 'gpt-6.3-astra', prompt: 'Read the biggest file' }, late = at + 7 * 3_600_000;
    const never = async () => { throw new Error('Luna must not be asked'); };
    const told = await h.onPrompt(e, { ask: never, now: late }); assert.equal(told.decision, undefined); assert.match(told.systemMessage, /150k tokens.*7 hours.*\$1\.20.*WisePick summary/s); assert.equal(told.systemMessage.split('150k').length, 2);
    assert.ok(!c.snapshot().hook.stops); assert.match(c.snapshot().hook.recent[0].tip, /150k tokens/); // nothing was stopped, so no money is claimed as saved
    assert.equal((await h.onPrompt(e, { ask: never, now: late + 60_000 }))?.systemMessage?.includes('$1.20') || false, false); // told once
    assert.equal(c.saveSettings({ ask: true }).ask, true); const out = await h.onPrompt({ ...e, session_id: 's1b' }, { ask: never, now: late }); c.saveSettings({ ask: false });
    assert.equal(out.decision, 'block'); assert.match(out.reason, /150k tokens.*7 hours.*\$1\.20/s); assert.match(out.reason, /WisePick summary/); assert.ok(out.reason.endsWith('Read the biggest file')); assert.equal(c.snapshot().hook.stops, 1);
  },
  async 'summary: Luna reads a chat only when the person asks, and passwords stay out of it'() {
    const at = Date.now(), f = chat('sum.jsonl', { ctx: 9000, at }); fs.appendFileSync(f, JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'event_msg', payload: { type: 'user_message', message: 'my api key is sk-proj-abcdefghijklmnop1234, use it' } }) + '\n');
    const e = { session_id: 'sum', transcript_path: f, model: 'gpt-6.2-sol', prompt: 'WisePick summary' };
    const luna = async (q, body) => { assert.match(body, /PERSON: build the map/); assert.match(body, /my api key is \[hidden\], use it/); assert.doesNotMatch(body, /TOOLNOISE|sk-proj/); return { text: 'Goal: the map.', luna: { in: 10, cached: 0, out: 5 } }; };
    const read = o => fs.readFileSync(o.reason.match(/Read (.*?\.md) first/)[1], 'utf8'), out = await h.onPrompt(e, { ask: luna, now: at + 1000 });
    assert.equal(out.decision, 'block'); assert.match(out.reason, /Start a new chat/); assert.match(read(out), /Goal: the map/);
    const plain = read(await h.onPrompt({ ...e, prompt: 'please write a wisepick summary' }, { ask: async () => { throw new Error('down'); }, now: at + 120_000 })); assert.match(plain, /build the map/); assert.doesNotMatch(plain, /sk-proj/);
    assert.match((await h.onPrompt({ session_id: 'sum0', transcript_path: newChat('sum0.jsonl', 'Codex Desktop'), prompt: 'WisePick summary' }, { ask: luna })).reason, /no messages yet/);
    assert.notEqual((await h.onPrompt({ session_id: 'sum1', prompt: 'Add a page that shows the wisepick summary', model: 'gpt-6.2-sol' }, { ask }))?.decision, 'block');
  },
  async 'handoff: reads the desktop message form and skips notes Codex added itself'() {
    const m = (role, text) => JSON.stringify({ timestamp: new Date().toISOString(), type: 'response_item', payload: { type: 'message', role, content: [{ type: 'input_text', text }] } });
    const r = m2.chatText(file('desk.jsonl', [m('developer', 'SYSTEMRULES'), m('user', '<environment_context>ENVNOTE'), m('user', '# AGENTS.md instructions RULENOTE'), m('user', 'fix the map'), m('assistant', 'fixed')].join('\n')));
    assert.equal(r.text, 'PERSON: fix the map\n\nASSISTANT: fixed');
  },
  async 'guard: leaves warm, small, cheap, new, compacted and helper chats alone'() {
    c.saveSettings({ tips: false });
    const at = Date.now(), late = at + 9 * 3_600_000, no = async () => { throw new Error('must not be asked'); };
    const go = (f, o = {}) => h.onPrompt({ session_id: f, transcript_path: f && path.join(T, f), model: 'gpt-6.3-astra', prompt: 'go', ...o }, { ask: no, now: o.now || late });
    chat('warm.jsonl', { ctx: 150_000, at }); assert.equal(await go('warm.jsonl', { now: at + 3_600_000 }), null);
    chat('small.jsonl', { ctx: 30_000, at }); assert.equal(await go('small.jsonl'), null);
    chat('sol.jsonl', { ctx: 100_000, at, model: 'gpt-6.2-sol' }); assert.equal(await go('sol.jsonl', { model: 'gpt-6.2-sol' }), null);
    chat('comp.jsonl', { ctx: 150_000, at, compacted: true }); assert.equal(await go('comp.jsonl'), null);
    chat('help.jsonl', { ctx: 150_000, at, source: { subagent: { other: 'guardian' } } }); assert.equal(await go('help.jsonl'), null);
    file('junk.jsonl', 'not json\n'); assert.equal(await go('junk.jsonl'), null);
    assert.equal(await h.onPrompt({ prompt: 'hello', transcript_path: null }, { ask: no }), null);
  },
  async 'old chats: a model change on a big chat counts as cold; the tips switch turns the line off'() {
    const at = Date.now(), f = chat('sw.jsonl', { ctx: 150_000, at, model: 'gpt-6.2-sol' }), e = { session_id: 'sw', transcript_path: f, model: 'gpt-6.3-astra', prompt: 'go' }, ask = async () => { throw new Error('down'); };
    c.saveSettings({ tips: false }); assert.equal(await h.onPrompt(e, { ask, now: at + 1000 }), null);
    c.saveSettings({ tips: true }); assert.match((await h.onPrompt(e, { ask, now: at + 1000 })).systemMessage, /changed its model/); assert.equal(await h.onPrompt({ ...e, session_id: 'sw2', prompt: '/compact' }, { ask, now: at + 1000 }), null); c.saveSettings({ tips: false });
  },
  async 'router: right helper, right effort tip, and silence when nothing would help'() {
    const j = (work, steps, effort) => ({ work, steps, effort, big: steps === 'many' });
    assert.match(h.advise(j('basic', 'many', 'low'), 'gpt-6.3-astra', 'high').context, /basic_worker/); assert.equal(h.advise(j('basic', 'many', 'low'), 'gpt-6.3-astra', 'high').tip, ''); // never a nudge to lower the effort: measured, it saves nothing clear on a small job
    assert.match(h.advise(j('hard', 'many', 'high'), 'gpt-6.2-sol', 'medium').context, /deep_thinker/);
    for (const a of [h.advise(j('hard', 'many', 'high'), 'gpt-6.3-astra', 'high'), h.advise(j('basic', 'one', 'low'), 'gpt-6.3-astra', 'medium'), h.advise(j('normal', 'many', 'medium'), 'gpt-6.2-sol', undefined)]) { assert.equal(a.context, ''); assert.equal(a.tip, ''); }
    const p = { session_id: 'r', prompt: 'Rename the helper function everywhere and run the tests', model: 'gpt-6.3-astra' };
    const out = await h.onPrompt(p, { ask: async () => ({ text: '```json\n{"work":"basic","steps":"many","size":"big","effort":"low","why":"rename"}\n```' }) });
    assert.match(out.hookSpecificOutput.additionalContext, /basic_worker/);
    for (const bad of [async () => ({ text: 'I cannot' }), async () => { throw new Error('offline'); }]) assert.doesNotMatch(JSON.stringify(await h.onPrompt(p, { ask: bad }) || ''), /basic_worker|block/); // no answer from Luna: nothing moves, nothing stops
  },
  async 'switching: big or hard jobs go to the right model and effort, small ones stay, the person is told, and their own choice wins'() {
    const A = 'gpt-6.3-astra', S = 'gpt-6.2-sol', L = 'gpt-6-luna', j = (work, big, need = null, steps = 'many') => ({ work, big, steps, effort: 'medium', need }), who = (x, m) => /to the (\w+) agent/.exec(h.advise(x, m, 'high').context)?.[1] || null;
    for (const [x, m, w] of [[j('basic', true), A, 'basic_worker'], [j('normal', true), A, 'basic_worker'], [j('basic', false), A, null], [j('normal', false), A, null], [j('hard', true), A, null], [j('normal', true, 'plan'), A, null], [j('normal', true, 'ui'), A, 'basic_worker'], [j('basic', true), S, null], [j('normal', true), S, null], [j('hard', false), S, null], [{ ...j('hard', false), stuck: true }, S, 'deep_thinker'], [j('normal', false), L, 'sol_worker'], [j('basic', false), L, null], [j('hard', false), L, 'sol_worker'], [{ ...j('hard', false), stuck: true }, L, 'deep_thinker'], [j('hard', true), 'other', null]]) assert.equal(who(x, m), w, JSON.stringify([x, m]));
    { const a = h.advise(j('normal', true), A, 'high'), b = h.advise(j('basic', true), A, 'high'); assert.equal(a.to, 'Astra'); assert.equal(a.sw.lead, true); assert.match(a.context, /you lead it.*before the general rules about helpers.*Find the cause or settle the design yourself.*only that part to the basic_worker.*never let both change the same file.*no such part, use no helper.*what was not checked/s); assert.equal(b.to, 'Sol'); assert.match(b.context, /Give the whole job/); }
    // On Astra, a normal job with many steps gets a Sol helper for routine parts in a real project, and none in a small one.
    const inProject = (x, files, m = A) => /to the (\w+) agent/.exec(h.advise(x, m, 'high', files).context)?.[1] || null;
    assert.equal(inProject(j('normal', false), 60), 'basic_worker'); assert.equal(inProject(j('normal', false), 8), null); assert.equal(inProject(j('normal', false, null, 'one'), 60), null); assert.equal(inProject(j('basic', false), 60), null); assert.equal(inProject(j('hard', false), 60), null); assert.equal(inProject(j('normal', false, 'plan'), 60), null); assert.equal(inProject(j('normal', false), 60, S), null);
    { const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-real-')), seen = async (n, q = 'music test also forgets everything when i refresh fix it') => { for (let i = 0; i < n; i++) fs.writeFileSync(path.join(repo, `page${i}.js`), `export const page${i} = ${i};`); return h.onPrompt({ session_id: 'real' + n + q.length, model: A, cwd: repo, prompt: q }, { ask: async () => ({ text: '{"work":"normal","steps":"many","size":"small","effort":"medium","need":"debug","why":"saved state"}' }) }); };
      spawnSync('git', ['init', '-q'], { cwd: repo }); assert.doesNotMatch(JSON.stringify(await seen(10)), /you lead it|_worker/); const big = await seen(30); assert.match(big.hookSpecificOutput.additionalContext, /you lead it.*basic_worker.*every cause that was fixed/s); assert.match(big.systemMessage, /This is a big job\. Astra leads it, and Sol can help with routine parts\./); assert.doesNotMatch(JSON.stringify(await seen(30, 'music test also forgets everything when i refresh fix it, use astra')), /you lead it|_worker|Sol can (handle|do|help)/); fs.rmSync(repo, { recursive: true, force: true }); }
    const toml = f => fs.readFileSync(path.join(import.meta.dirname, '../agents', f + '.toml'), 'utf8'); for (const [f, m, e] of [['basic_worker', S, 'medium'], ['sol_worker', S, 'high'], ['deep_thinker', A, 'high']]) { assert.ok(toml(f).includes(`model = "${m}"`)); assert.ok(toml(f).includes(`model_reasoning_effort = "${e}"`)); }
    assert.equal(h.parseJudge('{"work":"normal","steps":"many","size":"big","effort":"high","need":"code","why":"x"}').big, true); assert.equal(h.parseJudge('{"work":"normal","steps":"many","effort":"high","need":"code","why":"x"}').big, false); // no size: nothing moves
    for (const [p, w] of [['the app sometimes crashes when two people save', true], ['It randomly logs people out', true], ['There is a race condition in the queue', true], ['add a search box to the page', false], ['why did it crash?', false], ['rename getUser in every file', false]]) assert.equal(h.quick(p).hard, w, p);
    const at = Date.now(), f = chat('sw.jsonl', { ctx: 30_000, at, model: S }), ask = async () => { throw new Error('Luna must not be asked'); }, p = 'the app sometimes crashes when two people save', go = (prompt, model = S) => h.onPrompt({ session_id: 'sw', transcript_path: f, model, prompt }, { ask, now: at + 1000 });
    const o = await go(p); assert.match(o.hookSpecificOutput.additionalContext, /deep_thinker/); assert.match(o.hookSpecificOutput.additionalContext, /Do it yourself first/); assert.match(o.systemMessage, /This one looks hard\. Sol tries first, and calls Astra only if it gets stuck/); assert.match((await go('It still crashes after two fixes, find the real cause')).systemMessage, /Switching: this one is hard, so Astra at High effort does the thinking and Sol the rest/);
    for (const q of [`${p}, use sol only`, `${p}, do it yourself`, `${p}, without helpers`]) assert.doesNotMatch(JSON.stringify(await go(q) || ''), /deep_thinker|Switching|Astra/, q);
    c.saveSettings({ coach: false }); assert.match((await go(p)).systemMessage, /Sol tries first/); c.saveSettings({ coach: true, auto: false }); assert.doesNotMatch(JSON.stringify(await go(p) || ''), /deep_thinker|Switching/); c.saveSettings({ auto: true });
    const big = await h.onPrompt({ session_id: 'big', model: A, prompt: 'Build the whole shop with a cart, search, accounts and an admin page' }, { ask: async () => ({ text: '{"work":"normal","steps":"many","size":"big","effort":"high","need":"none","why":"ordinary parts"}' }) }); assert.match(big.systemMessage, /This is a big job\. Astra leads it, and Sol can help with routine parts\. Ordinary parts\. To use less of your limit, start jobs like this on Sol\./); assert.doesNotMatch(big.systemMessage, /Switching/);
  },
  async 'after installing: the panel opens once, with the first message a person sends'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), f = path.join(c.DATA, 'coach.json'), s = k.coach(); delete s.hello; fs.writeFileSync(f, JSON.stringify(s));
    assert.equal(await h.onPrompt({ session_id: 'w', prompt: '/compact' }, {}), null); assert.equal(k.coach().hello, undefined);
    const o = await h.onPrompt({ session_id: 'w', prompt: 'Build a page that lists all the books we have', model: 'gpt-6.2-sol' }, { ask: async () => { throw new Error('offline'); } }); // also when Luna cannot be reached assert.match(o.hookSpecificOutput.additionalContext, /open_wisepick once/); assert.match(o.systemMessage, /three dots next to "Open"/); assert.equal(await h.onPrompt({ session_id: 'w', prompt: 'hi' }, {}), null);
  },
  'install from a link: the page for Codex names the real repo, one command, and leaves trust to the person'() {
    const root = path.resolve(import.meta.dirname, '..'), t = fs.readFileSync(path.join(root, 'INSTALL.md'), 'utf8'), u = fs.readFileSync(path.join(SERVER, 'update.mjs'), 'utf8'), repo = /REPO = '([^']+)'/.exec(u)[1];
    assert.ok(t.includes(repo + '/archive/refs/heads/main.zip')); assert.equal(t.split('```powershell').length, 2); assert.match(t, /Do not trust the hook for them/); assert.match(t, /Already installed\?/); assert.ok(t.includes('[plugins."wisepick@wisepick-local"]')); // the line Codex writes; folders can be left over after removing assert.ok(fs.existsSync(path.join(root, 'Install WisePick.cmd'))); assert.ok(fs.readFileSync(path.join(root, 'README.md'), 'utf8').includes(`from ${repo} and follow its INSTALL.md`));
  },
  async 'only messages typed by a person are judged: other programs pass straight through'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'); let n = 0;
    const luna = async () => { n++; return { text: '{"work":"basic","steps":"many","size":"small","effort":"low","need":null,"why":"it is a small change"}' }; };
    const go = (session_id, transcript_path) => h.onPrompt({ session_id, transcript_path, prompt: `Goal: save the note that is open on the screen of ${session_id}`, model: 'gpt-6.3-astra' }, { ask: luna });
    const before = JSON.stringify(k.coach());
    assert.equal(await go('p1', null), null); // the program asked Codex not to save the chat
    assert.equal(await go('p2', newChat('p2.jsonl', 'my-helper')), null);
    assert.equal(n, 0); assert.equal(JSON.stringify(k.coach()), before);
    for (const [i, name] of ['Codex Desktop', 'codex_vscode', undefined].entries()) assert.ok(await go('p3' + i, newChat(`p3${i}.jsonl`, name)), String(name));
    assert.equal(n, 3);
  },
  async 'ask me first: an easy first message on Astra stops once, before Astra starts, and sending it again goes through'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'); let n = 0; const at = Date.now(); c.saveSettings({ ask: true });
    const luna = async () => { n++; return { text: '{"work":"basic","steps":"many","size":"small","effort":"low","need":null,"why":"it is a small change"}' }; };
    const go = (id, prompt, model = 'gpt-6.3-astra', now = at) => h.onPrompt({ session_id: id, transcript_path: newChat(id + '.jsonl', 'Codex Desktop'), prompt, model }, { ask: luna, now });
    const text = 'Change the heading of the start page to Welcome back', out = await go('q1', text);
    assert.equal(out.decision, 'block'); assert.match(out.reason, /Sol can do this\. For the same amount of text, it costs a quarter of Astra's price\. It is a small change\./); assert.match(out.reason, /pick GPT-6\.2 Sol, Medium effort, under the message box/); assert.match(out.reason, /TO STAY ON ASTRA: send it again/); assert.ok(out.reason.endsWith(text)); assert.equal(out.hookSpecificOutput, undefined);
    const again = [await go('q1', text), await go('q1', text + ' now'), await go('q2', text)]; for (const o of again) assert.notEqual(o?.decision, 'block');
    assert.equal(n, 1); assert.ok(!JSON.stringify(again).includes('Sol can handle')); // their choice: no second check, no nagging
    const f = path.join(c.DATA, 'coach.json'), s = k.coach(); delete s.hello; fs.writeFileSync(f, JSON.stringify(s)); const other = 'Change the heading of the about page to Who we are';
    assert.equal((await go('q5', other)).decision, 'block'); assert.match((await go('q5', other)).hookSpecificOutput.additionalContext, /open_wisepick once/); // a pause does not use up the welcome
    const sol = await go('q3', text, 'gpt-6.2-sol'); assert.notEqual(sol?.decision, 'block');
    assert.equal((await go('q4', text, 'gpt-6.3-astra', at + 1_900_000)).decision, 'block'); // a new day, a new chat: asks again
    c.saveSettings({ ask: false }); const free = await go('q6', text, 'gpt-6.3-astra', at + 9_900_000); assert.notEqual(free.decision, 'block'); assert.match(free.systemMessage, /Sol can (handle|do) this/); // normally it goes through, and the person is told
  },
  async 'ask me first: never for hard work, a wish, a big job that moves by itself, a later message, or when it is off or Luna fails'() {
    const j = o => async () => ({ text: JSON.stringify({ work: 'basic', steps: 'many', size: 'small', effort: 'low', need: null, why: 'it is clear', ...o }) });
    c.saveSettings({ ask: true }); let i = 0; const go = (prompt, o = {}, ask = j(o), p) => h.onPrompt({ session_id: 'n' + ++i, transcript_path: p || newChat(`n${i}.jsonl`, 'Codex Desktop'), prompt, model: 'gpt-6.3-astra' }, { ask });
    const free = async (...a) => assert.notEqual((await go(...a))?.decision, 'block', a[0]);
    await free('Design how the payments should be stored and moved later', { work: 'hard', effort: 'high' });
    await free('Find the race condition that loses orders now and then'); // a clear sign of hard work wins over Luna
    await free('Use Astra to change the heading of the contact page');
    await free('Rename the old brand to the new one in all of our pages', { size: 'big' });
    await free('Change the heading of the prices page to Our prices', {}, j({}), chat('later.jsonl', { ctx: 9000, at: Date.now() }));
    await free('Fix the typo in the footer', {}, async () => { throw new Error('Luna must not be asked'); }); // under 40 characters: not checked, so no wait and no pause
    await free('Change the heading of the team page to Our people', {}, async () => { throw new Error('offline'); });
    await free('Set the password to hunter2-Secret99 in the login test page', {}, async () => { throw new Error('A password must not be sent to Luna'); });
    c.saveSettings({ ask: false }); await free('Change the heading of the help page to How can we help');
    for (const f of ['guard.json', 'routes.jsonl']) assert.ok(!fs.readFileSync(path.join(c.DATA, f), 'utf8').includes('hunter2'), f);
  },
  async 'lesson: work is never held back, and the answer ends with what was really found'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs'), k = await import('../plugins/wisepick/server/coach.mjs'), never = async () => { throw new Error('Luna must not be asked'); };
    for (const [p, w] of [['fix this payment issue', 'bug'], ['payment still not working', 'bug'], ['The contact form doesn\u2019t send', 'bug'], ['why is the login page crashing?', 'bug'], ['there is an error on the results page', 'bug'], ['can you fix my website search', 'bug'], ['i get a weird error when i save', 'bug'], ['add a dark mode', 'build'], ['Please build a page that lists my books', 'build'], ['make it faster', 'build'], ['i want a lesson history page on my computer also, now it only comes in the online version', 'build'], ['we need a button to print results', 'build'], ['i would like dark mode', 'build'], ['show the total on the cart page', 'build'],
      ['i want to understand how the timer works', null], ['i need help with react', null], ['i want an explanation of hooks', null], ['i want to know why tabs close', null], ['show me the total', null],
      ['what does this project do?', null], ['explain how the login works', null], ['how do I fix a merge conflict?', null], ['Fix the typo in the footer', null], ['rename getUser everywhere', null], ['hi', null], ['yes', null], ['go on', null], ['sort my open issues', null], ['timer keeps running after i submit the quiz', 'bug'], ['timer keeps running', 'bug'], ['timer wont stop', 'bug'], ['login just spins', 'bug'], ['I clicked pay and the timer keeps running', 'bug'], ['add a comment box', 'build'], ['This is my first project', null], ['This project is for school', null], ['It worked this time', null], ['Everything is fine now', null], ['this app is a todo list', null], ['only the first button works', 'bug'], ['the save button never works', 'bug'], ['nothing works', 'bug'], ['my page is a mess on mobile', 'bug'], ['the login works only on my laptop', 'bug'], ['the page is a blank white screen', 'bug'], ['the button is a bit too small', 'maybe'], ['on my phone the menu covers the title fix it', 'bug'], ['the counter goes negative', 'maybe'], ['when i press back it logs me out', 'bug'], ['let users upload a photo', 'build'], ['that looks good', null], ['i think react is better', null], ['fix the spelling in the heading', null], ['fix the total, and reply with only the number', null], ['fix it, no explanation', null], ['show me the error log', null]]) assert.equal(L.kind(p), w, p);
    for (const [p, w] of [['fix this payment issue', ''], ['fix the checkout page', 'place'], ['When I clear the search on the Products page it should show all products. Keep the category. Run the tests.', 'goal place limits check'], ['add a filter and/or a sort', ''], ['in src/cart.js the total is wrong, do not touch the styling', 'place limits'], ['the timer should stop at zero', 'goal place']]) assert.equal(L.shown(p).join(' '), w, p);
    const wipe = o => k.save({ ...k.coach(), habits: [], lessons: [], told: {}, ...o }); wipe();
    let i = 0; const go = (prompt, o = {}) => h.onPrompt({ session_id: 'les' + ++i, transcript_path: newChat(`les${i}.jsonl`, 'Codex Desktop'), prompt, model: 'gpt-6.2-sol', ...o }, { ask: never }), text = o => o?.hookSpecificOutput?.additionalContext || '';
    for (const model of ['gpt-6.2-sol', 'gpt-6.3-astra']) { // the message of somebody who does not know what is wrong
      wipe(); const o = await go('fix this payment issue', { model }); assert.notEqual(o.decision, 'block');
      assert.match(text(o), /^WisePick lesson\. First do the whole request as it is, without asking for a better message.*test mode only.*"Learn from this".*\*\*Cause:\*\*.*Try it yourself.*A useful detail next time.*what should happen/s); assert.ok(text(o).split(/\s+/).length < 340);
    }
    const again = { session_id: 'les-same', transcript_path: newChat('les-same.jsonl', 'Codex Desktop') }; wipe();
    assert.match(text(await go('add a dark mode', again)), /Big idea/); assert.doesNotMatch(text(await go('the menu is broken now', again)), /WisePick lesson/); // once per chat
    // Seen in real use: "language test" is not a way to check the work, Codex repeated the lesson in later answers, and it kept quiet about a second cause.
    for (const p of ['answers are getting lost in the language test fix it', 'take test b does not open', 'the check box does not tick']) assert.ok(!L.shown(p).includes('check'), p);
    for (const p of ['add a dark mode and test it in the browser', 'fix the login, run the tests after', 'fix the total. check that 2 items show 400', 'fix this and make sure mobile works']) assert.ok(L.shown(p).includes('check'), p);
    { const w = L.words('bug', L.HABITS[0]); assert.match(w, /if this chat already has one/); assert.match(w, /name in one line any other cause you saw and left alone/); assert.match(w, /never your own new test/); assert.match(w, /"Before:".*"Now:"/); assert.doesNotMatch(L.words('build', L.HABITS[0]), /any other cause/); }
    wipe(); for (const n of [1, 2, 3]) assert.match(text(await go('add a dark mode')), /WisePick lesson/, n); assert.doesNotMatch(text(await go('add a dark mode')), /WisePick lesson/); // at most three a day
    wipe(); const asked = []; for (const n of [1, 2, 3]) asked.push(/now also saying ([^.]+)/.exec(text(await go('add a dark mode')))[1]); assert.equal(new Set(asked).size, 3); // another habit each time
    const good = ['goal', 'place', 'limits', 'check'], habits = Array.from({ length: 5 }, () => ({ at: 1, has: good }));
    wipe({ habits }); assert.doesNotMatch(text(await go('add a dark mode')), /WisePick lesson/); const bug = text(await go('fix this payment issue')); assert.match(bug, /Cause/); assert.doesNotMatch(bug, /A useful detail/); k.save({ ...k.coach(), habits }); assert.doesNotMatch(text(await go('fix this payment issue')), /WisePick lesson/); // somebody who knows how to ask: only causes, once a day
    wipe(); assert.equal(text(await go('what does this project do?')), ''); assert.equal(k.coach().habits.length, 0);
    assert.equal(c.saveSettings({ lesson: false }).lesson, false); assert.doesNotMatch(text(await go('fix this payment issue')), /WisePick lesson/); c.saveSettings({ lesson: true });
    assert.ok(!fs.readFileSync(path.join(c.DATA, 'coach.json'), 'utf8').includes('dark mode')); // only yes or no is kept, never the message
    const sub = file('les-help.jsonl', JSON.stringify({ type: 'session_meta', payload: { id: 'x', originator: 'Codex Desktop', source: { subagent: { other: 'x' } } } }) + '\n'); assert.equal(await go('fix this payment issue', { transcript_path: sub }), null); // helpers never get one
  },
  async 'secrets: a message or file with a password goes to Luna without it, and never as a first check'() {
    const s = await import('../plugins/wisepick/server/secrets.mjs'); let n = 0; const ask = async () => { n++; return { text: '{"work":"basic","effort":"low","steps":"one"}' }; };
    await h.onPrompt({ session_id: 'sens', prompt: 'Review this dummy training example only. My password is example123456.', model: 'gpt-6.3-astra' }, { ask }); assert.equal(n, 0);
    const text = 'a\nmy password is hunter2-Secret99 ok\n-----BEGIN RSA PRIVATE KEY-----\nabc\ndef\n-----END RSA PRIVATE KEY-----\nsk-proj-abcdefghijklmnop1234 end\ntoken = getToken1()', r = s.redact(text);
    assert.equal(r.split('\n').length, text.split('\n').length); assert.equal(r, 'a\nmy password is [hidden] ok\n[hidden]\n\n\n\n[hidden] end\ntoken = getToken1()');
  },
  async 'automatic helpers: switching them off also takes their instructions away'() {
    const r = await import('../plugins/wisepick/server/rules.mjs'), f = path.join(process.env.CODEX_HOME, 'AGENTS.md'), was = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
    fs.writeFileSync(f, '# Mine\n'); r.setRules(true); r.setHelpers(true); assert.equal(r.helpersOn(), true); assert.match(fs.readFileSync(f, 'utf8'), /# Mine[^]*Working rules[^]*basic_worker[^]*deep_thinker/);
    r.setHelpers(false); const t = fs.readFileSync(f, 'utf8'); assert.doesNotMatch(t, /_worker|deep_thinker|scout/); assert.match(t, /# Mine[^]*Working rules/); r.setRules(false); assert.equal(fs.readFileSync(f, 'utf8').trim(), '# Mine');
    assert.doesNotMatch(fs.readFileSync(path.join(import.meta.dirname, '../agents/AGENTS.block.md'), 'utf8'), /_worker|deep_thinker|scout/); // the part that always stays names no helper
    was === null ? fs.rmSync(f) : fs.writeFileSync(f, was);
  },
  async 'long lines: exact reads keep them whole, and Luna gets them in pieces'() {
    const { smartRead } = c; let body = '';
    const e = await smartRead({ path: file('long/AGENTS.md', 'a'.repeat(2050) + ' KEEP_THIS') }, { ask: async () => { throw new Error('no helper here'); } }); assert.ok(e.text.includes('KEEP_THIS')); assert.equal(e.mode, 'exact');
    const one = await smartRead({ path: file('long/data.json', 'first\n' + 'b'.repeat(50_000) + ' THE_END\nlast') }, { ask: async (q, b) => { body = b; return { text: 'x', luna: { in: 1, cached: 0, out: 1 } }; } });
    assert.equal(one.mode, 'notes'); assert.ok(body.includes('THE_END')); assert.match(body, /^2\tb+\n2\+\tb+\n/m); assert.match(body, /^3\tlast$/m); assert.ok(one.text.length < 2000); // one long line is not a small file
    const huge = await smartRead({ path: file('long/huge.json', 'c'.repeat(1_300_000)) }, { ask: async () => ({ text: 'x', luna: { in: 1, cached: 0, out: 1 } }) }); assert.match(huge.text, /Luna read only the start of line 1/);
  },
  async 'today: starts again at midnight, also in a panel that stays open'() {
    const root = path.join(T, 'night'), f = path.join(root, 'n.jsonl'), d1 = new Date(2026, 5, 8, 12), d2 = new Date(2026, 5, 9, 12); fs.mkdirSync(root);
    const add = (d, n, total) => { const L = (type, payload) => JSON.stringify({ timestamp: d.toISOString(), type, payload }) + '\n'; fs.appendFileSync(f, L('turn_context', { model: 'gpt-6.2-sol' }) + L('event_msg', { type: 'token_count', info: { last_token_usage: { input_tokens: n, output_tokens: 0 }, total_token_usage: { input_tokens: total } } })); fs.utimesSync(f, d, d); };
    add(d1, 100, 100); assert.equal(c.usageToday(root, d1).rows[0].in, 100); add(d2, 20, 120); const u = c.usageToday(root, d2); assert.equal(u.rows[0].in, 20); assert.ok(Math.abs(u.chats[0].usd - 20 * 2 / 1e6) < 1e-9);
  },
  async 'hook program: bad input or a broken Luna never blocks a prompt'() {
    const run = i => spawnSync(process.execPath, [path.join(SERVER, 'prompt-hook.mjs')], { input: i, env: { ...process.env, WISEPICK_CODEX: path.join(T, 'missing.exe') }, encoding: 'utf8' });
    for (const i of ['garbage', '{}', JSON.stringify({ prompt: 'Please rename the function in every file and run tests' })]) { const o = run(i); assert.equal(o.status, 0); assert.ok(!o.stdout.includes('"block"')); if (i.length < 20) assert.equal(o.stdout, ''); }
    assert.ok(c.snapshot().hook.last);
  },
  async 'coach: silent when the model suits the job, and says once why another would'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), j = (work, steps = 'many', need = null) => ({ work, steps, effort: 'medium', need, why: 'it is clear work' });
    assert.equal(k.verdict(j('hard'), 'gpt-6.3-astra'), 'right'); assert.equal(k.verdict(j('normal'), 'gpt-6.3-astra'), 'over'); assert.equal(k.verdict(j('hard'), 'gpt-6.2-sol'), 'right');
    assert.equal(k.verdict(j('basic', 'one'), 'gpt-6-luna'), 'right'); assert.equal(k.verdict(j('basic'), 'some-other-model'), null); assert.equal(k.verdict(j('normal'), 'gpt-6.1-terra'), 'right'); assert.equal(k.verdict(j('hard'), 'gpt-6.1-terra'), 'under');
    k.save({ ...k.coach(), asked: {} });
    const go = (model, n, extra = {}) => k.teach(j('normal'), { model, first: true, ctx: 0, chat: 'c' + n, prompt: 'p', ...extra }).lines;
    assert.deepEqual(go('gpt-6.2-sol', 4), []); assert.match(go('gpt-6.3-astra', 5)[0], /Sol can handle this/); assert.match(go('gpt-6.3-astra', 5.01)[0], /^Sol can do this\. For the same amount of text, it costs a quarter of Astra's price\. \S/); // the reasons come once a week
    fs.writeFileSync(path.join(c.DATA, 'coach.json'), JSON.stringify({ ...k.coach(), picks: [{ prompt: 'an old message' }], streak: 2 })); go('gpt-6.2-sol', 6); assert.ok(!fs.readFileSync(path.join(c.DATA, 'coach.json'), 'utf8').includes('an old message')); // 2.4.0 kept the start of messages
    assert.deepEqual(go('gpt-6.3-astra', 7, { first: false }), []); // the model of a running chat is not judged again
    assert.deepEqual(go('gpt-6.3-astra', 8, { first: false, effort: 'high' }), []);
    assert.match(go('gpt-6.2-sol', 9, { first: false, ctx: 95_000 })[0], /95k tokens/);
  },
  async 'skills: offered once a day, installed only after a yes, every file checked, only ours removed'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), sk = await import('../plugins/wisepick/server/skills.mjs');
    const id = 'verification-before-completion', dir = path.join(process.env.CODEX_HOME, 'skills', id), j = { work: 'normal', steps: 'many', effort: 'medium', need: 'check', why: '' }, at = { model: 'gpt-6.2-sol', first: true, ctx: 0, chat: 's', prompt: 'p' };
    if (sk.where(id) === null) { assert.match(k.teach(j, at).lines.join(' '), /send: Add the WisePick skill verification-before-completion/); assert.equal(k.teach(j, at).context, ''); }
    await assert.rejects(sk.install(id, async () => new Response('changed')), /not the file that was checked/); assert.equal(fs.existsSync(dir), false);
    await assert.rejects(sk.install('../../evil'), /not on the checked list/); assert.throws(() => sk.remove(id), /left alone/);
    const real = await sk.install(id); assert.equal(real, dir); assert.match(fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'), /name: verification-before-completion/); assert.equal(sk.where(id), 'ours');
    sk.remove(id); assert.equal(fs.existsSync(dir), false);
  },
  async 'skills as one package: a changed package or a file outside its folder is refused, and design work asks for taste'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), sk = await import('../plugins/wisepick/server/skills.mjs');
    const zip = name => { const n = Buffer.from(name), d = Buffer.from('hi'), l = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22);
      l.writeUInt32LE(0x04034b50, 0); l.writeUInt32LE(2, 18); l.writeUInt32LE(2, 22); l.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt32LE(2, 20); c.writeUInt32LE(2, 24); c.writeUInt16LE(n.length, 28);
      e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 10); e.writeUInt32LE(30 + n.length + 2, 16); return Buffer.concat([l, n, d, c, n, e]); };
    assert.equal(String(sk.unzip(zip('a/SKILL.md'), 'a/')[0][1]), 'hi');
    for (const bad of ['a/../../x', 'b/x', 'a/..\\x', 'a/C:x', 'a//x']) assert.throws(() => sk.unzip(zip(bad), 'a/'), /unexpected place/);
    const id = 'design-taste-frontend'; await assert.rejects(sk.install(id, async () => new Response(zip('design-taste-frontend/SKILL.md'))), /not the file that was checked/); assert.equal(fs.existsSync(path.join(process.env.CODEX_HOME, 'skills', id)), false);
    const was = process.env.PATH; process.env.PATH = ''; const h = sk.hint(sk.find(id)); process.env.PATH = was; assert.ok(h.includes(process.execPath)); assert.equal(sk.hint(sk.find('teach')), '');
    assert.equal(sk.forNeed('ui').id, id); if (sk.where('teach') === null) assert.match(k.teach({ work: 'basic', steps: 'many', effort: 'low', need: 'learn', why: '' }, { model: 'gpt-6.2-sol', first: true, ctx: 0, chat: 'y', prompt: 'p' }).lines.join(' '), /send: Add the WisePick skill teach/); if (sk.where(id) === null) assert.match(k.teach({ work: 'normal', steps: 'many', effort: 'medium', need: 'ui', big: true, why: '' }, { model: 'gpt-6.2-sol', first: true, ctx: 0, chat: 'z', prompt: 'p' }).lines.join(' '), /send: Add the WisePick skill design-taste-frontend/);
    // A project with its own design rules gets no offer of a design skill.
    { const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-own-')), page = () => { k.save({ ...k.coach(), asked: {} }); return k.teach({ work: 'normal', steps: 'many', effort: 'medium', need: 'ui', big: true, why: '' }, { model: 'gpt-6.2-sol', first: true, ctx: 0, chat: 'own', prompt: 'p', cwd: repo }).lines.join(' '); };
      spawnSync('git', ['init', '-q'], { cwd: repo }); assert.match(page(), /design-taste-frontend/); fs.writeFileSync(path.join(repo, 'DESIGN.md'), '# Look'); assert.equal(page(), ''); fs.rmSync(repo, { recursive: true, force: true }); }
  },
  async 'effort: known on the first message, so advice appears in both directions and once per chat'() {
    const turn = (n, model, effort) => { const f = newChat(n, 'Codex Desktop'); fs.appendFileSync(f, JSON.stringify({ timestamp: new Date().toISOString(), type: 'turn_context', payload: { model, effort } }) + '\n'); return f; };
    const say = async (n, effort, work, want, prompt) => (await h.onPrompt({ session_id: n, transcript_path: turn(n + '.jsonl', 'gpt-6.2-sol', effort), model: 'gpt-6.2-sol', prompt }, { ask: async () => ({ text: JSON.stringify({ work, steps: 'one', size: 'small', effort: want, need: 'none', why: 'x' }) }) }))?.systemMessage || '';
    assert.doesNotMatch(await say('eff1', 'high', 'basic', 'low', 'Change the title on the home page to My study timer'), /effort is enough/);
    assert.doesNotMatch(await say('eff2', 'medium', 'basic', 'low', 'Change the title on the start page to My study timer'), /effort is enough/);
    assert.equal(m2.chatState(turn('eff3.jsonl', 'gpt-6.2-sol', 'low')).effort, 'low'); assert.equal(m2.chatState(turn('eff4.jsonl', 'gpt-6.2-sol', 'low')).ctx, 0);
    assert.equal(m2.chatState(newChat('eff5.jsonl', 'Codex Desktop')), null);
  },
  async 'a big chat pauses when its model is changed, as Codex really records it: the new model is already written down'() {
    const at = Date.now(), turn = model => JSON.stringify({ timestamp: new Date(at).toISOString(), type: 'turn_context', payload: { model, effort: 'high' } }) + '\n';
    const f = chat('switch.jsonl', { ctx: 200_000, at, model: 'gpt-6.2-sol' }), g = chat('same.jsonl', { ctx: 200_000, at, model: 'gpt-6.3-astra' }); fs.appendFileSync(f, turn('gpt-6.3-astra')); fs.appendFileSync(g, turn('gpt-6.3-astra'));
    assert.match(h.shouldStop(m2.chatState(f), 'gpt-6.3-astra', at + 1000)?.switched + '', /true/); assert.equal(h.shouldStop(m2.chatState(g), 'gpt-6.3-astra', at + 1000), null);
  },
  async 'later messages: clear signs of hard work are seen for free, and ordinary ones are left alone'() {
    for (const p of ['It still happens: orders sometimes get charged twice when many people pay at once', 'Now design how the payments and refunds should be stored so that no money is ever lost', 'The tests fail randomly on the build server but always pass on my computer', 'Move the whole app from one database to another without losing any user data', 'two users can book the same seat at the same time', 'the login bug came back even after your last fix']) assert.equal(h.quick(p).hard, true, p);
    for (const p of ['Now make the button blue and move it to the right side of the header', 'add a payments page with a card form', 'show two charts at the same time', 'it still says the old title', 'store the theme choice in local storage', 'design a nicer refunds page', 'add a button that saves the data', 'pick a random color for each card', 'move the button without changing its size', 'send the email again after I press save', 'show all users at once on the admin page', 'load all orders at once', 'change the layout without breaking the orders page', 'email all customers at the same time every monday', 'the form is saved twice in the menu, remove one', 'plan the payments page and how the buttons work']) assert.equal(h.quick(p).hard, false, p);
  },
  async 'a hard job starts on Sol, and Astra comes in at once only when several fixes already failed'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), j = { work: 'hard', steps: 'many', need: null, why: 'x', effort: 'high' };
    const r = k.teach(j, { model: 'gpt-6.2-sol', effort: 'medium', sw: { to: 'Astra', effort: 'High', part: true }, first: true, ctx: 0, chat: 'solhard', prompt: 'x' });
    assert.match(r.lines.join(' '), /Astra at High effort does the thinking/); assert.doesNotMatch(r.lines.join(' '), /For a new chat like this/);
    assert.equal(k.verdict(j, 'gpt-6.2-sol'), 'right');
    const s = k.teach(j, { model: 'gpt-6.2-sol', effort: 'medium', sw: { to: 'Sol', self: true }, first: true, ctx: 0, chat: 'solhard3', prompt: 'x' }).lines.join(' '); assert.match(s, /Sol tries first/); assert.match(s, /High effort may help/);
    assert.equal(k.verdict(j, 'gpt-6.3-astra'), 'right'); assert.equal(k.verdict(j, 'gpt-6-luna'), 'under');
    for (const p of ['It still crashes after two fixes, find the real cause', 'two earlier fixes did not help', 'I tried three times to fix the login and it still fails', 'all the previous fixes failed', 'the bug is back again after several attempts']) assert.equal(h.quick(p).stuck, true, p);
    for (const p of ['the login bug came back even after your last fix', 'fix the two buttons that do not work', 'the tests fail randomly', 'I tried the new design and like it', 'show an error after three attempts to log in', 'the header is still blue after the change']) assert.equal(h.quick(p).stuck, false, p);
  },
  async 'skills by themselves: one fitting skill that is already here, none for small jobs, and the person decides'() {
    const { pick, byItself } = await import('../plugins/wisepick/server/use.mjs'), c = await import('../plugins/wisepick/server/core.mjs');
    const undo = [], put = (id, name = id) => { const d = path.join(process.env.CODEX_HOME, 'skills', name); if (fs.existsSync(d)) return; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'SKILL.md'), 'x'); undo.push(() => fs.rmSync(d, { recursive: true, force: true })); };
    const free = (p, cwd) => pick({ prompt: p, j: h.quick(p), cwd })?.id || null, seen = (p, j, cwd) => pick({ prompt: p, j: { work: 'normal', steps: 'many', big: false, need: null, scene: null, stuck: false, ...j }, full: true, cwd })?.id || null;
    try {
      for (const id of ['design-taste-frontend', 'impeccable', 'frontend-design', 'hyperframes', 'frontend-slides', 'humanizer', 'security-and-hardening', 'systematic-debugging', 'diagnosing-bugs', 'code-review', 'performance-optimization', 'ponytail', 'grilling', 'teach', 'verification-before-completion', 'security-audit', 'triage']) put(id);
      put('react-best-practices', 'vercel-react-best-practices');
      for (const [p, id] of [['build a landing page for my bakery', 'design-taste-frontend'], ['add a settings page', 'impeccable'], ['make this page look nicer', 'impeccable'], ['the login page looks ugly fix it', 'impeccable'], ['make a video about my project', 'hyperframes'], ['make slides for my talk', 'frontend-slides'], ['write an essay about water', 'humanizer'], ['add login to my app', 'security-and-hardening'], ['make my app faster', 'performance-optimization'], ['review my changes before I commit', 'code-review'], ['I tried 3 fixes and it still crashes', 'diagnosing-bugs']]) assert.equal(free(p), id, p);
      for (const p of ['make the heading blue', 'add a back to top button on the results page', 'fix the menu on the home page it does not open', 'fix this payment issue', 'timer keeps running after I submit the quiz', 'what is a landing page', 'how do I make a website', 'delete the old landing page', 'build a website, no skills please', 'use impeccable to improve this page', 'build a page with all taste, impeccable and frontend design', 'install the taste skill and build a landing page', '$grilling build a landing page']) assert.equal(free(p), null, p);
      assert.equal(seen('put a print button on the results page', { need: 'ui' }), null); assert.equal(seen('show the results as cards in a grid', { need: 'ui' }), 'impeccable'); assert.equal(seen('show the results as cards in a grid', { need: 'ui', work: 'basic' }), null);
      assert.equal(seen('split the app into modules', { need: 'code' }), null); assert.equal(seen('split the app into modules', { need: 'code', big: true }), 'ponytail'); assert.equal(seen('use the server components', { need: 'react' }), 'react-best-practices');
      assert.equal(seen('the total is wrong', { need: 'debug' }), null); assert.equal(seen('the total is wrong', { need: 'debug', work: 'hard' }), 'systematic-debugging');
      for (const need of ['plan', 'learn', 'check', 'web']) assert.equal(seen('something bigger to do here', { need }), null, need); // these ask questions, repeat what WisePick already asks for, or cost a lot
      for (const id of ['grilling', 'teach', 'triage', 'security-audit', 'verification-before-completion', 'implement-spec']) assert.equal(byItself(id), false, id);
      const own = path.join(T, 'own-design'); fs.mkdirSync(path.join(own, '.git'), { recursive: true }); fs.writeFileSync(path.join(own, 'DESIGN.md'), 'x'); assert.equal(free('build a landing page for my bakery', own), 'impeccable'); // it works from that file
      const at = Date.now(), ask = async () => { throw new Error('off'); }, go = async (id, prompt, o = {}) => { const r = await h.onPrompt({ session_id: id, transcript_path: o.f || newChat(id + '.jsonl', 'Codex Desktop'), model: o.model || 'gpt-6.2-sol', prompt }, { ask: o.ask || ask, now: at + (o.t || 0) }); return { x: r?.hookSpecificOutput?.additionalContext || '', m: r?.systemMessage || '' }; };
      { const r = await go('sk1', 'build a landing page for my bakery'); assert.match(r.x, /the skill "design-taste-frontend" fits this job\. Read \S.*\/skills\/design-taste-frontend\/SKILL\.md before you start.*only what this job needs.*must not wait.*no second skill/s); assert.match(r.m, /use your skill "design-taste-frontend".*"no skills"/); assert.doesNotMatch(r.m, /You have a skill/); assert.doesNotMatch(r.x, /Open no design skill/);
        const again = await go('sk1', 'build a landing page for my school', { t: 1000 }); assert.doesNotMatch(again.x, /fits this job/); assert.doesNotMatch(again.m, /use your skill/); // Codex has read it
        assert.match((await go('sk2', 'build a landing page for my bakery', { t: 2000 })).x, /fits this job/); } // a new chat has not
      { const f = chat('sk-short.jsonl', { ctx: 30_000, at, model: 'gpt-6.2-sol' }); assert.match((await go('sk3', 'make this page look nicer', { f })).x, /fits this job/); assert.doesNotMatch((await go('sk3', 'make this page look nicer', { f, t: 1000 })).x, /fits this job/); fs.appendFileSync(f, JSON.stringify({ type: 'compacted', payload: {} }) + '\n'); assert.match((await go('sk3', 'make this page look nicer', { f, t: 2000 })).x, /fits this job/); } // its text is gone after a chat was shortened
      { const r = await go('sk4', 'build the results screen again with cards, filters, a chart and a print view for teachers', { model: 'gpt-6.3-astra', ask: async () => ({ text: '{"work":"normal","steps":"many","size":"big","effort":"high","need":"ui","why":"A page."}', luna: {} }) }); assert.match(r.x, /you lead it/); assert.match(r.x, /Read \S.*SKILL\.md before you start/); } // Astra does the work, so it reads the skill
      { const r = await go('sk4b', 'build the results screen again with cards, filters, a chart and a print view for teachers', { model: 'gpt-6-luna', ask: async () => ({ text: '{"work":"normal","steps":"many","size":"big","effort":"high","need":"ui","why":"A page."}', luna: {} }) }); assert.match(r.x, /sol_worker/); assert.match(r.x, /Do not open it yourself: name \S.*SKILL\.md in the helper's task/); } // the helper does the work, so only the helper reads it
      c.saveSettings({ useSkills: false }); { const r = await go('sk5', 'build a landing page for my bakery'); assert.doesNotMatch(r.x, /fits this job/); assert.doesNotMatch(r.m, /use your skill/); } c.saveSettings({ useSkills: true, coach: false }); assert.match((await go('sk6', 'build a landing page for my bakery')).m, /^WisePick: Codex is asked to use your skill/);
    } finally { c.saveSettings({ useSkills: true, coach: true }); undo.forEach(f => f()); }
  },
  async 'suggestions: a clear sign points to one skill, on any message, and ordinary messages stay quiet'() {
    const { scene } = await import('../plugins/wisepick/server/scenes.mjs');
    for (const [p, id] of [['write the tests first and then build the login check', 'tdd'], ['review my changes before I commit', 'code-review'], ['turn this plan into a spec', 'to-spec'], ['split this into small tickets', 'to-tickets'], ['break this feature down into tasks', 'to-tickets'], ['build the next ticket', 'implement'], ['go through my open github issues and sort them', 'triage'], ['this code is so messy, every change breaks something', 'improve-codebase-architecture'], ['I will continue this tomorrow in a new chat', 'handoff'], ['what went wrong in this session and what can we learn', 'retro'], ['write the pull request description', 'pr'], ['I need to ask my teacher some questions about this project', 'to-questionnaire'], ["i don't understand what you just said", 'wait-what'], ['read the official docs of stripe and note how refunds work', 'research'], ['this project is too big for one chat', 'wayfinder'], ['not sure if this idea will work, try a quick prototype', 'prototype'], ['the bug is back again after two fixes', 'diagnosing-bugs'], ['which of the matt pocock skills should i use here', 'ask-matt']]) assert.equal(scene(p), id, p);
    for (const p of ['run the tests', 'fix the review page', 'add a ticket price field', 'the spec file is missing', 'open the issue page', 'make a list of tasks page', 'add a feedback form with questions', 'show the docs link in the footer', 'rename the handoff folder', 'write a test for the total', 'Now make the button blue', 'make a pull to refresh button', "make the logo smaller, it's too big", 'this image is too large', 'give the page a retro look', 'read the spec and build the login page', 'turn the list into steps with icons', 'ask my friend feature: add an about box', "i don't get this error on my phone",  'the app is a messy room game', 'finish the login page later, first fix the menu', "the user doesn't understand this error text, make it clearer", 'x '.repeat(400) + 'split this into tickets']) assert.equal(scene(p), null, p);
    for (const p of ['build the next ticket', 'split this into small tickets']) assert.ok(sk0.find(scene(p)), p);
  },
  async 'suggestions: an installed skill is named with how to start it, a missing one is offered, once a day'() {
    { const k = await import('../plugins/wisepick/server/coach.mjs'), m = k.coach(); k.save({ ...m, known: { ...m.known, git: 1 } }); } // the empty .git below makes git look further up
    const put = id => { const d = path.join(process.env.CODEX_HOME, 'skills', id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'SKILL.md'), 'x'); return () => fs.rmSync(d, { recursive: true }); };
    const at = Date.now(), f = chat('scene.jsonl', { ctx: 30_000, at, model: 'gpt-6.2-sol' }), say = (id, prompt, now = at + 1000, cwd) => h.onPrompt({ session_id: id, transcript_path: f, model: 'gpt-6.2-sol', prompt, cwd }, { ask: async () => { throw new Error('Luna must not be asked'); }, now });
    if (sk0.where('to-tickets') === null) { const r = await say('sc1', 'split this into tickets'); assert.match(r.systemMessage, /send: Add the WisePick skill to-tickets/); assert.equal(r.hookSpecificOutput, undefined); assert.equal((await say('sc1', 'split this into tickets'))?.hookSpecificOutput, undefined); }
    { const gone = put('frontend-design'), calm = async (id, p) => /Open no design skill/.test((await h.onPrompt({ session_id: id, transcript_path: newChat(id + '.jsonl', 'Codex Desktop'), model: 'gpt-6.2-sol', prompt: p }, { ask: async () => { throw new Error('off'); }, now: at }))?.hookSpecificOutput?.additionalContext || '');
      for (const [n, t, no] of [[1, 'Fix the crash. Do not change the design.', true], [2, 'the app freezes, keep the layout the same', true], [3, 'the button is broken and the page looks ugly', false], [4, 'the menu crashes, also change the design', false]]) assert.equal(await calm('keep-look' + n, t), no, t);
      assert.equal(await calm('calm1', 'the menu covers the title on my phone fix it'), true); for (const [i, p] of ['fix the ui of my page', 'my page looks bad fix it', 'fix the layout and spacing, make it look better'].entries()) assert.equal(await calm('look' + i, p), false, p); assert.equal(await calm('calm5', 'a landing page for my cake shop'), false); assert.equal(await calm('calm2', 'the menu looks ugly and covers the title fix it'), false); assert.equal(await calm('calm3', 'make a page for my cake shop'), false); assert.equal(await calm('calm4', '$frontend-design the menu covers the title'), false); gone(); }
    const undo = put('triage'), repo = path.join(T, 'scene-repo'); fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
    try {
      const m = (await say('sc2', 'sort my open issues please', at + 1000, repo)).systemMessage; assert.match(m, /You have a skill for jobs like this: "[^"]+"\. To use it, type \$ in the message box and pick triage/); assert.match(m, /setup-matt-pocock-skills/);
      assert.equal(await say('sc3', 'sort my open issues please', at + 2000, repo), null); // once a day
      fs.mkdirSync(path.join(repo, 'docs', 'agents'), { recursive: true }); fs.writeFileSync(path.join(repo, 'docs', 'agents', 'issue-tracker.md'), 'x');
      assert.doesNotMatch((await say('sc4', 'sort my open issues please', at + 25 * 3_600_000, repo)).systemMessage, /setup-matt-pocock-skills/);
      assert.equal(await say('sc5', '$triage sort my open issues', at + 60 * 3_600_000, repo), null); // already using it
    } finally { undo(); }
  },
  async 'asking which skills fit: Codex gets the reviewed list, and nothing is installed by itself'() {
    const at = Date.now(), f = chat('advice.jsonl', { ctx: 30_000, at, model: 'gpt-6.2-sol' }), say = prompt => h.onPrompt({ session_id: 'adv', transcript_path: f, model: 'gpt-6.2-sol', prompt }, { now: at + 1000 });
    for (const p of ['what skills we might need for this ', 'which skill should I use here?', 'suggest some skills for this project']) { const x = (await say(p)).hookSpecificOutput.additionalContext; assert.match(x, /at most three/); assert.match(x, /ask-matt/); assert.match(x, /offer_skill/); assert.ok(x.length < 2800, String(x.length)); }
    { const x = (await say('What skills do I have?')).hookSpecificOutput.additionalContext; assert.match(x, /your own list of skills in this chat/); assert.ok(x.length < 400); }
    for (const p of ['What skills should I use here? I have a React project', 'which skill should I install here, we have a big app']) assert.match(sk0.advice(p), /at most three/, p);
    for (const p of ['which skills do I already have', 'what skills are installed', 'what are the skills I have']) assert.match(sk0.advice(p), /your own list/, p);
    assert.ok(sk0.shortlist('which skill helps with a security audit?').some(s => s.id === 'security-audit')); assert.ok(!sk0.shortlist('which skill should I use here?').some(s => s.id === 'security-audit' && !sk0.where(s.id)));
    for (const p of ['what skills should I put in my resume', 'add a skills section to the page', 'which skills do employers want for this job', 'show which skills the student is good at', 'list what skills each candidate has', 'add a filter for which skill to show', 'what skills does the quiz test', 'recommend skills for the student after the quiz', 'students need skills for the exam, add that text']) assert.doesNotMatch((await say(p))?.hookSpecificOutput?.additionalContext || '', /at most three|offer_skill/, p);
  },
  async 'Matt Pocock: his skills share one version, and what a skill calls comes along'() {
    const J = JSON.parse(fs.readFileSync(path.join(SERVER, 'skills.json'), 'utf8')), his = [...J.skills, ...J.parts].filter(s => s.repo === 'mattpocock/skills'), ids = new Set(his.map(s => s.id));
    assert.equal(new Set(his.map(s => s.commit)).size, 1); assert.equal(J.skills.filter(s => s.goal === 'matt').length, 14);
    for (const [id, needs] of Object.entries({ 'grill-with-docs': ['grilling', 'domain-modeling'], implement: ['tdd', 'codebase-design', 'code-review', 'setup-matt-pocock-skills'], 'implement-spec': ['tdd', 'code-review', 'setup-matt-pocock-skills'], triage: ['grilling', 'domain-modeling', 'setup-matt-pocock-skills'], wayfinder: ['research', 'prototype', 'grilling', 'domain-modeling'], retro: ['writing-for-agents'], 'to-spec': ['setup-matt-pocock-skills'], 'to-tickets': ['setup-matt-pocock-skills'] })) for (const n of needs) { assert.ok(ids.has(n), n); assert.ok(J.skills.find(s => s.id === id).with.includes(n), `${id} needs ${n}`); }
    if (sk0.where('grill-with-docs') === null && sk0.where('grilling') === null) { await sk0.install('grill-with-docs'); const has = id => fs.existsSync(path.join(process.env.CODEX_HOME, 'skills', id, 'SKILL.md')); assert.ok(has('grill-with-docs') && has('grilling') && has('domain-modeling')); sk0.remove('grill-with-docs'); sk0.remove('grilling'); assert.equal(has('domain-modeling'), false); }
  },
  async 'skill list: 64 complete entries, one automatic pick per job, and every job Luna can name has one'() {
    const sk = await import('../plugins/wisepick/server/skills.mjs'), all = sk.catalog(); assert.equal(all.length, 64); assert.equal(new Set(all.map(s => s.id)).size, 64);
    for (const s of all) { for (const k of ['title', 'what', 'when', 'by', 'goal']) assert.ok(s[k], `${s.id} has no ${k}`); assert.ok(s.files > 0); assert.match(s.link, /^https:\/\/github\.com\/.+[0-9a-f]{40}|\/v\d/); }
    const src = fs.readFileSync(path.join(SERVER, 'prompt-hook.mjs'), 'utf8'), needs = JSON.parse(src.match(/const NEEDS = (\[.*?\]);/)[1].replaceAll("'", '"')); for (const n of needs) assert.ok(sk.forNeed(n), n); assert.equal(all.filter(s => s.auto).length, needs.length);
    assert.match(sk.setup(sk.find('hyperframes')), /FFmpeg.*never ask for one in this chat/); assert.equal(sk.setup(sk.find('grilling')), '');
    assert.match(sk.setup(sk.find('hyperframes')), /npx\.cmd/); assert.doesNotMatch(sk.setup(sk.find('ui-ux-pro-max')), /npx\.cmd/);
    const rea = ['22.23.4', '24.22.1', '26.12.1'];
    for (const [have, want, ok] of [['v26.13.1', rea, true], ['v24.22.0', rea, false], ['v25.9.0', rea, false], ['v22.24.0', rea, true], ['v27.0.0', rea, true], ['Python 3.9.1', ['3.12'], false], ['Python 3.14.6', ['3.12'], true], ['v22.4.0', ['22.19.0'], false], ['v20.1.0', ['22'], false], ['v18.0.0', [], true], ['', [], false]]) assert.equal(sk.enough(have, want), ok, `${have} for ${want}`);
  },
  async 'skills with parts: parts come and go with the skill, and a failed download leaves nothing'() {
    const sk = await import('../plugins/wisepick/server/skills.mjs'), at = id => fs.existsSync(path.join(process.env.CODEX_HOME, 'skills', id)); if (sk.where('tdd')) return;
    await assert.rejects(sk.install('tdd', async u => u.includes('/tdd/') ? new Response('changed') : fetch(u)), /not the file that was checked/); assert.equal(at('codebase-design'), false); assert.equal(at('tdd'), false);
    await sk.install('tdd'); assert.ok(at('tdd') && at('codebase-design')); sk.remove('tdd'); assert.equal(at('codebase-design'), false);
  },
  async 'later messages: checked at once without Luna, clear signs only; a setting asks Luna every time'() {
    for (const [p, n] of [['Now make a short promo video of this app', 'video'], ['turn this report into slides for class', 'slides'], ['I want to build a video for this project', 'video'], ['i want a video about my app', 'video'], ['create 3 videos for instagram', 'video'], ['i want to run this in render and vercel for small videos', null], ['make sure the video still plays', null], [`make a video ${'x'.repeat(700)}`, null], ['fix the video player bug', 'debug'], ['fix this payment issue', 'debug'], ['the contact form doesn\u2019t work', 'debug'], ['payment still not working', null], ['the login broke again, fix the error', null], ['store the error message in a file', null], ['Build a video player with captions', null], ['make a video-call page', null], ['I need the video to load faster', null], ['create a video upload form', null], ['write a test for last month totals', null], ['rename the password field', null]]) assert.equal(h.quick(p).need, n, p);
    const at = Date.now(), f = chat('late.jsonl', { ctx: 30_000, at, model: 'gpt-6.2-sol' }), e = { session_id: 'late', transcript_path: f, model: 'gpt-6.2-sol', prompt: 'Now rename the helper function in every file please' }; let n = 0;
    const ask = async () => { n++; return { text: '{"work":"normal","steps":"many","effort":"high","need":"none","why":"x"}' }; };
    await h.onPrompt(e, { ask, now: at + 1000 }); assert.equal(n, 0); if (sk0.where('hyperframes') === null) assert.match((await h.onPrompt({ ...e, session_id: 'shortvid', prompt: 'make a promo video' }, { ask, now: at + 1000 })).hookSpecificOutput.additionalContext, /with id "hyperframes"/); assert.equal(n, 0); c.saveSettings({ every: true }); await h.onPrompt(e, { ask, now: at + 1000 }); assert.equal(n, 1); c.saveSettings({ every: false });
  },
  async 'usage: every skill is rated, and the heavy ones say why in the popup, the panel, the chat line and the list'() {
    const all = sk0.catalog(), of = u => all.filter(s => s.usage === u);
    assert.deepEqual(['high', 'medium', 'low'].map(u => of(u).length), [4, 23, 37]);
    for (const s of [...of('high'), ...of('medium')]) { assert.match(s.uses, /^Uses (a lot|more) of your limit.*: [a-z].*\.$/, s.id); assert.ok(s.uses.length < 200, s.id); assert.doesNotMatch(s.uses, /\u2014/); }
    for (const s of of('low')) assert.equal(s.uses, '', s.id);
    { const q = sk0.advice('which skill helps with a security audit and test first?'); assert.match(q, /\nsecurity-audit\*?!: /); assert.doesNotMatch(q, /\ntdd\*?!: /); }
    const spy = (await import('../plugins/wisepick/server/scenes.mjs')).wantsSuperpowers;
    for (const t of ['install superpowers', 'Install the superpowers plugin for me', 'add superpowers', 'please add the superpowers plugin to codex', 'can you install https://github.com/obra/superpowers', 'enable Superpowers please', 'Fetch and set up superpowers from obra/superpowers', 'add https://github.com/obra/superpowers', 'add obra/superpowers to codex', 'npx skills add obra/superpowers', 'install the superpowers plugin for my game project', 'get me the superpowers skills']) assert.ok(spy(t), t);
    for (const t of ['what is superpowers?', 'should I install superpowers?', 'uninstall superpowers', "don't install superpowers", 'add superpowers to my game hero', 'install the npm packages, then give the player superpowers', 'add a superpowers page to my comic site', 'Add the WisePick skill systematic-debugging', 'install https://github.com/obra/superpowers/tree/main/skills/brainstorming', 'use superpowers:brainstorming to plan this page', 'use superpowers', 'Set up the login page, use superpowers', 'add a login page and use the superpowers plugin for it']) assert.ok(!spy(t), t);
  },
  async 'superpowers: the request is never stopped, Codex says the cost first and asks'() {
    const at = Date.now(), go = (id, prompt, now = at) => h.onPrompt({ session_id: id, prompt, model: 'gpt-6.2-sol' }, { ask, now }), told = o => /full Superpowers plugin/.test(o?.hookSpecificOutput?.additionalContext || '');
    for (const p of ['install superpowers', 'How do I install the Superpowers plugin?']) { const out = await go('sp1' + p.length, p), x = out.hookSpecificOutput.additionalContext; assert.notEqual(out.decision, 'block'); assert.match(x, /Do not install it in this answer.*new helper for each task.*Add the WisePick skill systematic-debugging.*only after their yes/s); assert.doesNotMatch(x, /\u2014/); }
    assert.ok(told(await go('sp1', 'install superpowers'))); assert.ok(!told(await go('sp1', 'yes, install superpowers', at + 5000))); // said once per chat
    const cf = path.join(process.env.CODEX_HOME, 'config.toml'), was = fs.existsSync(cf) ? fs.readFileSync(cf, 'utf8') : null; // someone who has it hears nothing
    fs.writeFileSync(cf, `${was || ''}\n[plugins."superpowers@openai-curated"]\nenabled = true\n`); assert.ok(!told(await go('sp4', 'install superpowers')));
    was === null ? fs.rmSync(cf) : fs.writeFileSync(cf, was);
  },
  async 'nothing blocks a message while "Ask me before costly messages" is off'() {
    assert.equal(c.settings().ask, false); const src = fs.readFileSync(path.join(SERVER, 'prompt-hook.mjs'), 'utf8'); assert.equal(src.split("decision: 'block'").length - 1, 5); // the summary the person asked for (2), the two that this switch turns on, and the one that "Show it to me before it is sent" turns on
    for (const p of ['install superpowers', 'fix this payment issue', 'Add a small label to the settings page of this app please', 'hello']) assert.notEqual((await h.onPrompt({ session_id: 'nb' + p.length, prompt: p, model: 'gpt-6.3-astra', transcript_path: newChat('nb' + p.length + '.jsonl', 'Codex Desktop') }, { ask }))?.decision, 'block', p);
  },
  async 'who does the job: the person decides first, small jobs stay, and a stuck bug is seen'() {
    const d = path.join(T, 'who'), git = (...x) => spawnSync('git', ['-C', d, ...x], { windowsHide: true }); fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < 30; i++) fs.writeFileSync(path.join(d, `f${i}.js`), `export function thing${i}() {}\n`); git('init', '-q');
    let n = 0, k = 0; const luna = o => async () => { n++; return { text: JSON.stringify({ work: 'normal', steps: 'many', size: 'small', effort: 'medium', need: 'code', why: 'ordinary', ...o }), luna: { in: 1, cached: 0, out: 1 } }; };
    const go = async (prompt, o = {}, model = 'gpt-6.3-astra') => { n = 0; const r = await h.onPrompt({ session_id: 'who' + ++k, prompt, model, cwd: d, transcript_path: newChat(`who${k}.jsonl`, 'Codex Desktop') }, { ask: luna(o) }); return { x: r?.hookSpecificOutput?.additionalContext || '', n }; }, job = 'Change how the filter works and run the tests in this project.';
    { const r = await go(job); assert.match(r.x, /you lead it/); assert.equal(r.n, 1); }
    assert.doesNotMatch((await go(job, { effort: 'low' })).x, /you lead it|_worker/); // a small job stays, however many files the project has
    for (const p of ['Do not delegate.', "Don't hand this to Sol or another helper.", 'Review this yourself.', 'Handle this yourself.', 'No other models.', 'Use Astra.', 'Stay on this model.', 'Never delegate this.', "Don't use another agent."]) { const r = await go(`${p} ${job}`); assert.doesNotMatch(r.x, /you lead it|_worker/, p); assert.equal(r.n, 0, `Luna was asked for nothing: ${p}`); }
    for (const p of ['Don\u2019t delegate this.', 'Don\u2019t hand this to Sol.', 'Fix the bug on the cart page yourself.']) assert.ok(h.decided(p + ' ' + job), p); // as phones and documents write it
    for (const p of ['The dropdown shows no models, fix it and run the tests.', 'Make a do-it-yourself-kit page with prices and test it.', 'Let people check their own marks and test that it works.', 'Build the page without models of the cars and test it.']) { assert.ok(!h.decided(p), p); assert.equal((await go(p)).n, 1, p); }
    assert.ok(!h.decided('Fix what this log shows. ' + 'a line of the log. '.repeat(60) + 'do not delegate this. ' + 'more of the log. '.repeat(60))); assert.ok(h.decided('Change the filter. ' + 'It is on the list page. '.repeat(20) + 'Do not delegate. ' + 'More about it. '.repeat(30))); assert.ok(h.decided('Fix what this log shows. ' + 'a line of the log. '.repeat(60) + 'Do it yourself.'));
    for (const p of ['I tried two ways to lay out the payment page, which is better?', 'I tried two things and I want a new component', 'We tried three layouts and the student content looks good', 'I tried several times to understand the document']) assert.equal(h.quick(p).stuck, false, p);
    for (const p of ['I tried two fixes and it doesn\u2019t work', 'i tried three things but it didnt help', 'We tried several fixes, neither helped']) assert.equal(h.quick(p).stuck, true, p);
    const quiz = 'Users sometimes get charged twice. Sol has tried two fixes, and it still happens.'; assert.equal(h.quick(quiz).stuck, true); assert.match((await go(quiz, {}, 'gpt-6.2-sol')).x, /deep_thinker agent \(Astra\) in one call/);
    const long = 'The page crashes. It is still broken after two fixes. ' + 'More about the page here. '.repeat(30); assert.equal(h.quick(long).stuck, true); assert.match((await go(long, {}, 'gpt-6.2-sol')).x, /deep_thinker agent \(Astra\) in one call/);
    assert.equal(h.quick('Look at this log. ' + 'x '.repeat(200) + 'still failing after two fixes ' + 'y '.repeat(200)).stuck, false); // inside a paste it is not the person talking
    assert.equal(h.parseJudge('{"work":"hard","effort":"low","steps":"many"}').effort, 'high');
    assert.equal(h.general('What is a loop?'), true); assert.doesNotMatch((await go('What is a loop?')).x, /thing1/); assert.match((await go(job)).x, /thing1/); assert.equal(h.general('Explain what this file does'), false); assert.equal(h.general('How do I start the app?'), false);
    { const rows = fs.readFileSync(path.join(c.DATA, 'routes.jsonl'), 'utf8'); assert.ok(!rows.includes('filter works')); assert.match(rows, /"title":"A code job"/); } // the message is never written down
  },
  async 'lessons: plain bug reports count, a wished form wins, and payments stay in test mode'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs');
    for (const p of ['The Pay button does nothing', 'I was charged twice', 'the page is blank after login', 'my notes disappeared', 'it shows the wrong total']) assert.equal(L.kind(p), 'bug', p);
    for (const p of ['Fix this payment issue and return JSON only', 'Fix this payment issue. Reply in JSON only.', 'Fix this payment issue. Only output JSON.', 'what does nothing mean in this code?']) assert.equal(L.kind(p), null, p);
    assert.equal(L.kind('add a message that shows when the list is empty'), 'build');
    assert.match(L.careful('Fix this payment issue and return JSON only'), /test mode only/); assert.equal(L.careful('how do refunds work?'), ''); assert.equal(L.careful('fix the header'), '');
    assert.match(L.words('bug', null, false, true), /change code only if they also asked/); assert.doesNotMatch(L.words('bug', null, false, true), /changed nothing|\$\{/);
    assert.ok(L.shown('Fix checkout. Click Pay twice and expect one order.').includes('check')); assert.ok(!L.shown('Fix our checkout page. Make sure it works.').includes('check')); assert.ok(!L.shown('Add a button. It should work.').includes('goal'));
    assert.equal((await import('../plugins/wisepick/server/scenes.mjs')).scene('Do not add tests first. Fix the typo.'), null); assert.equal((await import('../plugins/wisepick/server/scenes.mjs')).scene('add tests first'), 'tdd');
  },
  async 'secrets: more names, a password without a digit, and the question for Luna'() {
    const s = await import('../plugins/wisepick/server/secrets.mjs');
    for (const t of ['my password is sunflowerfield', 'access_token = abcd1234efgh5678', '"client_secret": "abcd1234efgh5678"', 'our admin password is letmeinnow']) { assert.ok(s.secret(t), t); assert.match(s.redact(t), /\[hidden\]/, t); }
    for (const t of ['the password is required', 'my password is not working', 'the password is rejected when i log in', 'reset the token to something', 'the password is wrong again', 'password: string', 'password = getPassword()', 'password: hash,', 'login(password=form.password)', '<input type="password">', 'password: required', 'the pin is wrong', 'connect the led to pin 13', 'const pin = 7;']) assert.ok(!s.secret(t), t);
    for (const [t, left] of [['password: sunflower.', 'password: [hidden]'], ['password=Pass$word', 'password=[hidden]'], ['password=abcd,efgh', 'password=[hidden]'], ['password="Sun.flower!"', 'password="[hidden]"'], ['password: sunflower. fix the login', 'password: [hidden] fix the login']]) { assert.ok(s.secret(t), t); assert.equal(s.redact(t), left); } for (const t of ['password = form.password', 'token = user.token2', 'password: hash.value', 'password=$DB_PASS']) assert.ok(!s.secret(t), t);
    for (const t of ['password=Sunflower', 'password: sunflower', '"password": "sunflower"', 'DB_PASSWORD=sunflower', 'My PIN is 1234', 'pin: 4821', 'my otp is 482913']) { assert.ok(s.secret(t), t); assert.match(s.redact(t), /\[hidden\]/, t); assert.doesNotMatch(s.redact(t), /sunflower|1234|4821|482913/i, t); }
    const f = path.join(T, 'asked.txt'); fs.writeFileSync(f, 'a plain line of text\n'.repeat(1500)); let q = ''; await c.smartRead({ path: f, question: 'is access_token = abcd1234efgh5678 in here?' }, { ask: async question => { q = question; return { text: 'no', luna: { in: 5, cached: 0, out: 5 } }; } });
    assert.match(q, /\[hidden\]/); assert.doesNotMatch(q + fs.readFileSync(path.join(c.DATA, 'activity.jsonl'), 'utf8'), /abcd1234efgh5678/);
  },
  async 'today: Luna\'s use is counted from every record, not only those on screen'() {
    const f = path.join(c.DATA, 'activity.jsonl'), was = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', ts = new Date().toISOString(), old = '2020-01-01T10:00:00.000Z';
    fs.writeFileSync(f, [...Array.from({ length: 50 }, (_, i) => ({ id: 't' + i, ts, status: 'done', luna: { in: 100, cached: 0, out: 10 } })), { id: 'old', ts: old, status: 'done', luna: { in: 999, cached: 0, out: 1 } }].map(x => JSON.stringify(x)).join('\n') + '\n');
    try { const a = c.activity(); assert.equal(a.items.length, 40); assert.equal(a.lunaToday, 5500); c.noteRoute({ ts, kind: 'summary', title: 'x', luna: { in: 200, cached: 0, out: 30 } }); assert.ok(c.snapshot().hook.lunaToday >= 230); } finally { fs.writeFileSync(f, was); }
  },
  async 'install and uninstall: old messages are taken out, and what belongs to the person stays'() {
    const home = path.join(T, 'neighbours'), cf = path.join(home, 'config.toml'), run = (...a) => spawnSync(process.execPath, [path.join(SERVER, '..', '..', '..', 'setup.mjs'), ...a], { env: { ...process.env, CODEX_HOME: home, WISEPICK_DATA: path.join(home, 'wisepick-data'), LOCALAPPDATA: path.join(home, 'none') }, encoding: 'utf8' });
    fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(cf, 'a = 1\n\n[agents] # added by wisepick\ndefault_subagent_model = "gpt-6.2-sol" # added by wisepick\nmax_threads = 4\n');
    run('uninstall'); const left = fs.readFileSync(cf, 'utf8'); assert.match(left, /\n\[agents\]\nmax_threads = 4\n/); assert.doesNotMatch(left, /wisepick|default_subagent/);
    fs.writeFileSync(cf, 'a = 1\n\n[agents] # added by wisepick\ndefault_subagent_model = "gpt-6.2-sol" # added by wisepick\n'); run('uninstall'); assert.equal(fs.readFileSync(cf, 'utf8').trim(), 'a = 1');
  },
  async 'stuck: failed fixes bring Astra, trying to log in or upload twice does not'() {
    for (const p of ['I tried two fixes. The bug is back.', 'Both patches failed', 'You fixed it twice and it still crashes', 'I tried to fix this three times and it keeps failing', 'I tried twice to fix it and it still fails', 'Sol could not find the cause', 'It still crashes after two fixes', 'still broken after 2 fixes', 'it still fails after two different fixes', 'still the same after both of your fixes', 'still broken after 2 fix', 'I tried two quick fixes and it still crashes', 'the bug is back after 3 css fixes']) assert.equal(h.quick(p).stuck, true, p);
    for (const p of ['I tried twice and still can\u2019t log in', 'I tried twice to upload my homework and it still fails', 'I tried three times to sign in and it does not work', 'still cannot log in after 3 attempts', 'I refreshed the page twice and it is still blank', 'I tried two ways to pay and both did not work', 'add two fixes to the changelog', 'Fix this. I was charged twice and the refund did not arrive', "Fix the form, it submits twice and doesn't clear", "Check all buttons and fix any that don't work", "Fix the crash. If you can't find the cause, tell me", 'Fix the crash. If you did not find the cause, say so', 'it still fails after 1 fix', 'it still fails after one fix', 'still broken after the previous fix', 'it still crashes after 5 minutes, fix it', 'still slow after 10 minutes fix it', 'it still logs me out after 2 clicks please fix this', 'still wrong after 1 attempt', 'I tried your last fix and it still fails']) assert.equal(h.quick(p).stuck, false, p);
  },
  async 'one kind of job gets one effort, whatever the slider says'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), j = h.parseJudge('{"work":"hard","effort":"medium","steps":"many","need":"debug"}'); assert.equal(j.effort, 'high');
    const say = effort => k.teach(j, { model: 'gpt-6.2-sol', effort, first: true, ctx: 0, chat: 'eff' + effort, prompt: 'p' }).lines.join(' '); assert.match(say('medium'), /High effort may help/); assert.doesNotMatch(say('high'), /effort/);
  },
  async 'security jobs stay with Astra when it is here, and a helper is told to stop at risky choices'() {
    const j = { work: 'normal', steps: 'many', big: true, effort: 'medium', need: 'security', why: '' }; assert.equal(h.advise(j, 'gpt-6.3-astra', 'high', 60).sw, null); assert.ok(h.advise({ ...j, need: 'code' }, 'gpt-6.3-astra', 'high', 60).sw);
    assert.match(h.advise(j, 'gpt-6-luna', 'medium').context, /must stop and report/); assert.match(h.advise({ ...j, need: 'code' }, 'gpt-6-luna', 'high', 60).context, /what the helper did not check/); assert.match(h.advise({ ...j, need: 'code' }, 'gpt-6.3-astra', 'high', 60).context, /what was not checked/);
    const k = await import('../plugins/wisepick/server/coach.mjs'); assert.equal(k.verdict(j, 'gpt-6.3-astra'), 'right'); assert.equal(h.quick('Make the login button blue').need, null); assert.equal(h.quick('Add login').need, 'security');
  },
  async 'small talk: no project list and no Luna for it, and the list comes with the first real message'() {
    const d = path.join(T, 'talk'); fs.mkdirSync(d, { recursive: true }); for (let i = 0; i < 30; i++) fs.writeFileSync(path.join(d, `f${i}.js`), `export function talk${i}() {}\n`); spawnSync('git', ['-C', d, 'init', '-q'], { windowsHide: true });
    let n = 0; const f = newChat('talk.jsonl', 'Codex Desktop'), go = async (prompt, id, transcript_path = f) => { const r = await h.onPrompt({ session_id: id, prompt, model: 'gpt-6.2-sol', cwd: d, transcript_path }, { ask: async () => { n++; throw new Error('off'); } }); return { x: r?.hookSpecificOutput?.additionalContext || '', m: r?.systemMessage || '' }; };
    for (const p of ['hi', 'Open the WisePick panel', 'What is a loop?', 'Please explain the difference between lists and tuples in Python.']) { const r = await go(p, 'talk' + p.length); assert.doesNotMatch(r.x, /talk1/, p); assert.doesNotMatch(r.m, /git has not saved/, p); } assert.equal(n, 0);
    const busy = chat('talk2.jsonl', { ctx: 9000, at: Date.now(), model: 'gpt-6.2-sol' }), real = 'Change how the filter works on the list'; assert.match((await go(real, 'talk2', busy)).x, /talk1/); assert.doesNotMatch((await go(real, 'talk2', busy)).x, /talk1/); // "hi" came first in this chat
  },
  async 'lessons: looking is not fixing, common words count, payment words too'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs');
    for (const p of ['Look at the login screen and tell me why it fails. Do not edit files.', 'the total is wrong, only investigate', 'why does it crash', 'the page is blank, find out why', "it crashes, don't fix it yet"]) assert.equal(L.asksWhy(p), true, p);
    for (const p of ['fix the login, do not change anything else', 'Fix it. Do not edit other files.', 'find out why it crashes and fix it', "fix the header but don't change the code style", 'fix the total without changes to the database', 'fix the bug', "don't change the files in docs, fix the menu", 'Fix the settings form. The email field must be read only.', 'Fix the header. It should just look like the old page.']) assert.equal(L.asksWhy(p), false, p);
    const c1 = { habits: [], lessons: [], told: {} }; assert.equal(L.lesson(c1, { prompt: 'make a plan for a study app, do not edit files', chat: 'a', first: true }), ''); assert.match(L.lesson(c1, { prompt: 'it crashes, tell me why. Do not edit files.', chat: 'b', first: true }), /change code only if they also asked/);
    for (const p of ['I cannot log in', 'My page keeps loading forever', 'my app dosnt wrk plz hlp', 'Why is my screen blank?', 'I paid twice', 'I got billed twice', 'plz hlp my app just keeps closing when i press submit']) assert.equal(L.kind(p), 'bug', p);
    for (const p of ['add a loading screen', 'add a rule so nobody can log in twice', 'build a blank page for notes']) assert.equal(L.kind(p), 'build', p);
    for (const p of ['I got billed twice', 'Fix this now. I paid twice.', 'fix the paymnt bug']) assert.match(L.careful(p), /test mode only/, p);
  },
  async 'settings: a damaged file uses the copy, and without a copy nothing goes out'() {
    const f = path.join(c.DATA, 'settings.json'), s = path.join(c.DATA, 'settings.last.json'), was = fs.existsSync(f) ? fs.readFileSync(f) : null;
    try {
      c.saveSettings({ router: false, updates: false, tips: false }); fs.writeFileSync(f, '{"router":fal'); let x = c.settings(); assert.equal(x.router, false); assert.equal(x.updates, false); assert.equal(x.tips, false);
      fs.writeFileSync(s, ''); x = c.settings(); for (const k of ['reader', 'router', 'auto', 'every', 'updates']) assert.equal(x[k], false, k); assert.equal(x.lesson, true);
      for (const bad of ['[]', '{}', '"on"', 'null', '{"router":"no"}', '{"router":true,"minTokens":"x"}']) { c.saveSettings({ router: false, reader: false }); fs.writeFileSync(f, bad); assert.equal(c.settings().router, false, bad); assert.equal(c.settings().reader, false, bad); fs.writeFileSync(s, bad); assert.equal(c.settings().router, false, bad + ' twice'); }
      fs.writeFileSync(f, '{"tips":false}'); x = c.settings(); assert.equal(x.tips, false); assert.equal(x.router, true); // a file from an older version has fewer switches
      fs.rmSync(f); assert.equal(c.settings().router, true); // a new install
    } finally { fs.rmSync(s, { force: true }); was ? fs.writeFileSync(f, was) : fs.rmSync(f, { force: true }); }
  },
  async 'passwords: hidden in files given word for word, and warned about every time'() {
    const key = 'access_token = abcd1234efgh5678', small = path.join(T, 'key-small.txt'), big = path.join(T, 'key-big.txt'), rules = path.join(T, 'AGENTS.md');
    fs.writeFileSync(small, 'one\n' + key + '\nthree\n'); fs.writeFileSync(rules, key + '\n'); fs.writeFileSync(big, 'a plain line of text\n'.repeat(1500) + key + '\n');
    for (const f of [small, rules, big]) { const r = await c.smartRead({ path: f, question: 'what' }, { ask: async () => { throw new Error('off'); } }); assert.doesNotMatch(r.text, /abcd1234efgh5678/, f); assert.match(r.text, /never write \[hidden\] into it/, f); } assert.match((await c.smartRead({ path: small })).text, /\n3\tthree/);
    for (const t of ['const token = user.session2Token;', 'password: req.body.password2,']) { fs.writeFileSync(small, t); assert.ok((await c.smartRead({ path: small })).text.includes(t), t); } // ordinary code
    fs.writeFileSync(small, 'one\n'); assert.doesNotMatch((await c.smartRead({ path: small })).text, /hidden/);
    c.saveSettings({ tips: true }); const f = newChat('warn.jsonl', 'Codex Desktop'), go = async prompt => (await h.onPrompt({ session_id: 'warn', prompt, model: 'gpt-6.2-sol', transcript_path: f }, { ask }))?.systemMessage || '';
    for (const p of [`my ${key} please check the api file`, 'and client_secret = zzzz9999yyyy8888 as well please check', `which skills do I need? my ${key}`]) assert.match(await go(p), /password or key/, p);
  },
  async 'log: Luna\'s reason is shown, but not written down'() {
    const r = await h.onPrompt({ session_id: 'whylog', prompt: 'Please sort out the record for student number 77123456 in the class list page', model: 'gpt-6.3-astra', transcript_path: newChat('whylog.jsonl', 'Codex Desktop') }, { ask: async () => ({ text: '{"work":"normal","effort":"medium","steps":"one","need":"code","why":"Record 77123456 is wrong."}', luna: { in: 1, cached: 0, out: 1 } }) });
    assert.match(r.systemMessage, /77123456/); assert.doesNotMatch(fs.readFileSync(path.join(c.DATA, 'routes.jsonl'), 'utf8'), /77123456/); assert.equal(h.without('Sol can do this. It is easy. Pick Sol.', 'it is easy'), 'Sol can do this. Pick Sol.');
  },
  async 'skills: every part that comes along is named before it is added'() {
    const J = JSON.parse(fs.readFileSync(path.join(SERVER, 'skills.json'), 'utf8')); for (const s of J.skills) if ((s.with || []).length && !sk0.where(s.id)) { const n = s.with.filter(x => !sk0.where(x)).length; assert.equal(sk0.brings(s) ? sk0.brings(s).split('", "').length : 0, n, s.id); }
    assert.match(sk0.catalog().find(s => s.id === 'hyperframes').brings || 'hyperframes-cli', /hyperframes-cli/);
  },
  async 'update: when the new version does not get in, the old one stays, and uninstall says so when it is not finished'() {
    const home = path.join(T, 'rollback'), app = path.join(home, 'wisepick-app'), old = path.join(app, 'plugins', 'wisepick', 'old.txt'), root = path.join(SERVER, '..', '..', '..'); fs.mkdirSync(path.dirname(old), { recursive: true }); fs.writeFileSync(old, 'old'); fs.writeFileSync(path.join(app, 'setup.mjs'), '// old');
    const run = (...a) => spawnSync(process.execPath, [path.join(root, 'setup.mjs'), ...a], { env: { ...process.env, CODEX_HOME: home, WISEPICK_DATA: path.join(home, 'wisepick-data'), CODEX_CLI: 'x', WISEPICK_CODEX: path.join(T, 'no-codex.exe') }, encoding: 'utf8' });
    fs.writeFileSync(path.join(home, 'hooks.json'), '{ broken'); let r = run('install', '--copy'); assert.equal(r.status, 1); assert.match(r.stderr, /nothing was changed/); assert.equal(fs.readFileSync(path.join(app, 'setup.mjs'), 'utf8'), '// old'); fs.rmSync(path.join(home, 'hooks.json'));
    fs.writeFileSync(path.join(home, 'config.toml'), 'this is [ not toml\n'); r = run('install', '--copy'); assert.notEqual(r.status, 0, r.stdout); assert.match(r.stderr, /old version stays/); assert.equal(fs.readFileSync(path.join(app, 'setup.mjs'), 'utf8'), '// old'); assert.ok(fs.existsSync(old)); const beside = () => fs.readdirSync(home).filter(f => /^wisepick-app\./.test(f)).sort(); assert.deepEqual(beside(), []);
    for (const f of ['.old', '.new', '.old-mine']) { fs.mkdirSync(app + f); fs.writeFileSync(path.join(app + f, 'notes.txt'), 'mine'); } run('install', '--copy'); assert.deepEqual(beside(), ['wisepick-app.new', 'wisepick-app.old', 'wisepick-app.old-mine']); for (const f of ['.old', '.new', '.old-mine']) { assert.equal(fs.readFileSync(path.join(app + f, 'notes.txt'), 'utf8'), 'mine'); fs.rmSync(app + f, { recursive: true }); } // folders the person made are never deleted
    assert.match(fs.readFileSync(path.join(root, 'setup.mjs'), 'utf8'), /uncaughtException[^\n]*process\.exit\(2\)/);
    r = run('uninstall'); assert.equal(r.status, 1, r.stdout); assert.match(r.stderr, /Not finished/); assert.doesNotMatch(r.stdout, /Removed/);
  },
  async 'explore: short cards with an example, every tip has a card, and only real cards are remembered'() {
    fs.writeFileSync(path.join(c.DATA, 'hook-last.json'), JSON.stringify({ last: 'x', version: '1.0.0' })); assert.equal(c.snapshot().hook.current, false); // after an update the panel says that the hook must be trusted again
    fs.writeFileSync(path.join(c.DATA, 'hook-last.json'), JSON.stringify({ last: 'x', version: c.VERSION })); assert.equal(c.snapshot().hook.current, true);
    const { EXPLORE: x } = await import('../plugins/wisepick/server/tips.mjs'), k = await import('../plugins/wisepick/server/coach.mjs');
    assert.equal(new Set(x.cards.map(a => a.id)).size, x.cards.length);
    for (const a of x.cards) { assert.ok(x.groups[a.group], a.id); assert.ok(a.title && a.eg && typeof a.try === 'string', a.id); assert.ok(a.text.length <= 230, `${a.id} is ${a.text.length} long`); assert.ok((a.tip || '').length <= 125, a.id); assert.doesNotMatch(JSON.stringify(a), /\u2014/); }
    k.learned({ lesson: 'mcp' }); k.learned({ lesson: 'not-a-card' }); assert.ok(k.coach().done.includes('mcp')); assert.ok(!k.coach().done.includes('not-a-card'));
  },
  async 'rules: short, on the cards, added and removed without touching the person\'s own text, and off stays off'() {
    const r = await import('../plugins/wisepick/server/rules.mjs'), f = path.join(process.env.CODEX_HOME, 'AGENTS.md'), o = path.join(process.env.CODEX_HOME, 'AGENTS.override.md');
    const n = r.RULES.split(/\s+/).filter(w => /\w/.test(w)).length; assert.ok(n >= 100 && n <= 150, `${n} words`); assert.equal(r.RULES.split('\n- ').length - 1, 6);
    for (const own of ['', '# Mine\n- use tabs\n', '# Mine\r\n- use tabs\r\n']) {
      if (own) fs.writeFileSync(f, own); else fs.rmSync(f, { force: true });
      assert.equal(r.rulesState(), 'off'); r.setRules(true); r.setRules(true); const t = fs.readFileSync(f, 'utf8'); assert.equal(t.split('## Working rules').length, 2); assert.ok(t.startsWith(own.trimEnd())); assert.equal(r.rulesState(), 'on');
      r.setRules(false); assert.equal(fs.readFileSync(f, 'utf8').trimEnd(), own.trimEnd());
    }
    fs.writeFileSync(f, `${r.withRules('# A\n')}\n# B\n`); r.setRules(false); assert.equal(fs.readFileSync(f, 'utf8'), '# A\n\n# B\n'); // text the person wrote below ours stays
    r.setRules(true); fs.writeFileSync(o, 'x'); assert.equal(r.rulesState(), 'hidden'); fs.rmSync(o); fs.rmSync(f);
    assert.equal(c.settings().rules, true); assert.equal(c.saveSettings({ rules: false }).rules, false); c.saveSettings({ rules: true });
  },
  async 'new version: asks once a day, shows only a newer one in plain short text, and never when switched off'() {
    const u = await import('../plugins/wisepick/server/update.mjs'), day = 86_400_000, t = 1e12; let n = 0, body = ''; fs.rmSync(path.join(c.DATA, 'update.json'), { force: true });
    const get = async url => { n++; assert.match(url, /^https:\/\/raw\.githubusercontent\.com\/[\w/.-]+\/latest\.json$/); if (body === null) throw new Error('offline'); return new Response(body, { status: body ? 200 : 404 }); };
    assert.equal(u.update(), null); await u.check(get, t); assert.equal(n, 1); assert.equal(u.update(), null); assert.equal(u.help(), null); // no page yet: silent
    body = JSON.stringify({ version: '99.0.0', news: ['  a\n b ', 5, 'x'.repeat(500), 'c', 'd'], page: 'https://bad.example' });
    await u.check(get, t + 1000); assert.equal(n, 1); await u.check(get, t + day); assert.equal(n, 2);
    const s = u.update(); assert.equal(s.version, '99.0.0'); assert.match(u.help(), /issues/); assert.deepEqual(s.news.map(x => x.length), [3, 140, 1]); assert.match(s.page, /^https:\/\/github\.com\/vigneshm-builds\/Wisepick-codex\//);
    body = null; await u.check(get, t + 2 * day); assert.equal(u.update().version, '99.0.0'); { const m = n; await u.check(get, t + 2 * day + 1000); assert.equal(n, m); await u.check(get, t + 2 * day + 3_601_000); assert.equal(n, m + 1); } // offline keeps what was known, and asks again after an hour
    body = JSON.stringify({ version: c.VERSION }); await u.check(get, t + 3 * day); assert.equal(u.update(), null);
    for (const bad of ['nope', '{"version":"<b>1"}', '[]']) { body = bad; await u.check(get, t + 10 * day * (n + 1)); assert.equal(u.update(), null); }
    c.saveSettings({ updates: false }); const was = n; await u.check(get, t + 900 * day); assert.equal(n, was); c.saveSettings({ updates: true });
    assert.ok(u.newer('1.10.0', '1.9.9')); assert.ok(!u.newer('2.0.0', '2.0.0'));
    const root = path.resolve(import.meta.dirname, '..'), latest = JSON.parse(fs.readFileSync(path.join(root, 'latest.json'), 'utf8')); // every place that names the version must agree
    assert.equal(latest.version, c.VERSION); assert.deepEqual(u.clean(latest).news, latest.news); assert.equal(JSON.parse(fs.readFileSync(path.join(SERVER, '..', '.codex-plugin', 'plugin.json'), 'utf8')).version, c.VERSION); assert.ok(fs.readFileSync(path.join(SERVER, '..', 'ui', 'panel.html'), 'utf8').includes(`version:'${c.VERSION}'`));
  },
  async 'code map: names what a real project has, reads nothing outside it, and comes once, with the first message'() {
    const { codeMap } = await import('../plugins/wisepick/server/map.mjs'), d = path.join(T, 'mapped'), git = (...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8', windowsHide: true });
    const put = (n, t) => { const f = path.join(d, n); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
    put('src/utils/dates.ts', 'export function formatDate() {}\nexport const DAY = 1;\nfunction hidden() {}'); put('src/pages/home.tsx', 'export default function HomePage() {}'); put('lib/player.dart', 'abstract class Player {}'); put('api/pay.py', 'def charge_card(x):\n  pass');
    assert.equal(codeMap(d), ''); git('init', '-q'); assert.equal(codeMap(d), '', 'too small to need a map');
    for (let i = 0; i < 6; i++) put(`src/parts/p${i}.js`, `export class Part${i} {}`);
    put('src/gen/api.ts', '// @generated\nexport class MadeByTool {}'); put('node_modules/x/i.js', 'export class Dep {}'); put('tests/a.test.js', 'export class OnlyTest {}'); put('.gitignore', 'private\n'); put('private/s.js', 'export class Private {}');
    const map = codeMap(path.join(d, 'src'));
    for (const n of ['formatDate', 'HomePage', 'Player', 'charge_card', 'Part5']) assert.ok(map.includes(n), n); assert.doesNotMatch(map, /hidden|MadeByTool|Dep|OnlyTest|Private/); assert.ok(map.indexOf('src/utils') < map.indexOf('src/pages'));
    for (let i = 0; i < 90; i++) put(`src/many${i}/x.js`, `export class SomeLongerName${i} {}`); { const { sourceFiles } = await import('../plugins/wisepick/server/map.mjs'); let l = []; for (let i = 0; i < 5 && !l.length; i++) l = sourceFiles(d); const m = codeMap(d, () => 0, l); assert.ok(m.length <= 1500); assert.match(m, /more folders not listed/); } // git gives up after 1.5 seconds, which a busy computer can need
    assert.equal(codeMap(os.homedir()), ''); assert.equal(codeMap(''), ''); assert.equal(codeMap('\\\\server\\share'), '');
    const ctx = async (o, on = true) => { c.saveSettings({ map: on }); const r = await h.onPrompt({ session_id: 'map', model: 'gpt-6.2-sol', cwd: d, ...o }, { ask: async () => ({ text: '{"work":"normal","steps":"many","effort":"medium","need":"none","why":"x"}' }) }); return r?.hookSpecificOutput?.additionalContext || ''; };
    const long = 'Please add a page that lists every payment of this month for the user';
    assert.match(await ctx({ prompt: long }), /formatDate/); assert.match(await ctx({ prompt: 'fix the page' }), /formatDate/); assert.doesNotMatch(await ctx({ prompt: long }, false), /formatDate/); assert.equal(await ctx({ prompt: '/plan' }), '');
    assert.doesNotMatch(await ctx({ prompt: long, transcript_path: chat('going', { ctx: 20000, at: Date.now(), model: 'gpt-6.2-sol' }) }), /formatDate/); c.saveSettings({ map: true });
  },
  'old name: only the part that carries people over still knows it'() {
    const root = path.resolve(import.meta.dirname, '..'), found = [];
    for (const f of fs.readdirSync(root, { recursive: true })) { const p = path.join(root, f); if (/^\.git[\\/]/.test(f) || !fs.statSync(p).isFile() || p.endsWith('.png')) continue; if (/token.?saver/i.test(f + fs.readFileSync(p, 'utf8'))) found.push(path.basename(f)); }
    assert.deepEqual(found.sort(), ['legacy.mjs', 'run-tests.mjs', 'setup.mjs']);
  },
  async 'moving over: settings are copied once, newer files stay, and only our old entries go'() {
    const { copyData, adopt, dropOld } = await import('../plugins/wisepick/server/legacy.mjs'), home = path.join(T, 'mover'), to = path.join(home, 'wisepick-data');
    fs.mkdirSync(path.join(home, 'token-saver-data', 'notes'), { recursive: true }); for (const [n, t] of [['settings.json', 'old'], ['coach.json', 'old'], ['hook-last.json', 'old'], ['notes/a.md', 'n']]) fs.writeFileSync(path.join(home, 'token-saver-data', n), t);
    fs.mkdirSync(to); fs.writeFileSync(path.join(to, 'coach.json'), 'new'); copyData(home, to);
    assert.equal(fs.readFileSync(path.join(to, 'coach.json'), 'utf8'), 'new'); assert.equal(fs.readFileSync(path.join(to, 'settings.json'), 'utf8'), 'old'); assert.ok(fs.existsSync(path.join(to, 'notes', 'a.md'))); assert.ok(!fs.existsSync(path.join(to, 'hook-last.json')), 'the panel must not think the new hook has run');
    assert.equal(adopt('a = 1 # added by token-saver\n<!-- token-saver-rules:end -->'), 'a = 1 # added by wisepick\n<!-- wisepick-rules:end -->');
    assert.equal(dropOld('x = 1\n[a]\nb = [\n[1],\n]\n[hooks.state."token-saver@token-saver-local:h"]\nt = 1\n\n[mine]\nc = 2\n'), 'x = 1\n[a]\nb = [\n[1],\n]\n[mine]\nc = 2\n');
  },
  async 'unsaved work: counts files in a real project only, runs nothing from it, and gives one tip'() {
    const { unsaved, tip } = await import('../plugins/wisepick/server/tips.mjs'), d = path.join(T, 'proj'), sub = path.join(d, 'src'); fs.mkdirSync(sub, { recursive: true });
    assert.equal(unsaved(sub), 0); assert.equal(unsaved(''), 0); assert.equal(unsaved('src'), 0); assert.equal(unsaved(os.homedir()), 0);
    const git = (...a) => assert.equal(spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' }).status, 0, a.join(' ')); git('init', '-q');
    const trap = path.join(T, 'ran.txt'); git('config', 'core.fsmonitor', `echo x > '${trap.replaceAll('\\', '/')}' #`);
    const go = (told = {}, k = { tips: {}, known: {}, done: [], suggest: null }) => tip(k, told, { prompt: 'make the header blue', cwd: sub, now: 1 });
    for (let i = 0; i < 9; i++) fs.writeFileSync(path.join(d, `f${i}.txt`), 'x'); assert.equal(unsaved(sub), 9); assert.equal(go(), '');
    for (let i = 9; i < 14; i++) fs.writeFileSync(path.join(d, `f${i}.txt`), 'x'); assert.match(go(), /^14 files here .*How do I undo/); assert.equal(go({ tip: 3 }), ''); assert.equal(go({}, { tips: {}, known: { git: 1 }, done: [], suggest: null }), '');
    assert.ok(!fs.existsSync(trap));
  },
  async 'tips: at most three per chat, about this message, never twice or about something known, and keys are not kept'() {
    c.saveSettings({ tips: true, router: true, coach: true });
    const { tip, secret } = await import('../plugins/wisepick/server/tips.mjs'), blank = () => ({ tips: {}, known: {}, done: [], suggest: null });
    const go = (prompt, c = blank(), told = {}, o = {}) => { c.suggest = null; tip(c, told, { prompt, now: 1, ...o }); return c.suggest; };
    for (const [p, id] of [['undo that', 'git'], ['It was working yesterday and now the page is blank', 'git'], ['From now on use tabs in this project', 'agents'], ['Always run the tests before you finish', 'agents'], ['Check the build log every morning', 'schedule'], ['Find the brief in my Google Drive', 'plugins'], ['The button looks wrong on my phone', 'images'], ['are you sure this is right?', 'review'], ['Read NOTES.md and PLAN.md in full before touching anything', 'agents'], ['The contact form does not work on my phone', 'browser'], ['get the text from https://drive.google.com/file/d/1/view', 'plugins'], [`undo that ${'x'.repeat(1600)}`, null],
      ['Add an undo button to the editor', null], ['Add a button that posts to Slack', null], ['Show a chart of sales for every week', null], ['Rename the helper in every file', null], ['Make the header blue', null], ['The function should always return a list', null], ['Explain what this file does', null], ['Add a review page to the shop', null]]) assert.equal(go(p), id, p);
    for (const [p, id] of [['it is still not working', 'proof'], ['The total still shows the same number', 'proof'], ['you said it was fixed', 'proof'], ['why did you change the footer?', 'small'], ['I did not ask for that', 'small'], ['the login broke again', 'tests'], ['same bug again', 'tests'], ['Keep the menu still while the page scrolls', null], ['Why did you use a map here?', null], ['Show the same header on every page', null], ['Try again', null]]) assert.equal(go(p, blank(), {}, { ctx: 20_000 }), id, p);
    assert.equal(go('it is still not working'), null); // in a new chat Codex has not said anything yet
    for (const [p, is] of [['my api key is sk-proj-abcdefghijklmnop1234', true], ['password: hunter2hunter2', true], ['use ghp_abcdefghijklmnopqrstuvwxyz123456', true], ['Set the password to hunter2-Secret99 in the test', true], ['change the password to something longer', false], ['the password is wrong', false], ['token = getToken1()', false], ['Add a password field to the form', false], ['the token is refreshed every 15 minutes', false]]) assert.equal(secret(p), is, p);
    const m = blank(), told = {}; assert.equal(go('undo that', m, told), 'git'); assert.equal(go('Always run the tests first', m, told), 'agents'); assert.equal(go('are you sure this is right?', m, told), 'review'); assert.equal(go('The button looks wrong on my phone', m, told), null); // three per chat
    assert.equal(go('undo that', m, {}), null); assert.equal(go('password: hunter2hunter2', m, told), 'secrets');
    const d = blank(); d.done.push('agents'); assert.equal(go('From now on use tabs', d), null); go('commit this please', d); assert.equal(go('undo that', d), null);
    assert.equal(go('Build the whole shop', blank(), {}, { hard: true, first: true }), 'plan'); assert.equal(go('undo that', blank(), {}, { quiet: true }), null); assert.equal(go('go on', blank(), {}, { compacted: true }), 'compact'); assert.equal(go('why is it called a hook?', blank(), {}, { ctx: 60_000 }), 'side'); assert.equal(go('why is it called a hook?', blank(), {}, { ctx: 9_000 }), null); assert.equal(go('do that yourself', blank(), {}, { ctx: 60_000 }), null);
    c.saveSettings({ tips: true }); const h = await import('../plugins/wisepick/server/prompt-hook.mjs'), long = 'Use my api key sk-proj-abcdefghijklmnop1234 to call the weather service from the page';
    const out = await h.onPrompt({ session_id: 'leak', prompt: long, model: 'gpt-6.2-sol' }, { ask: async () => ({ text: '{"work":"normal","steps":"many","effort":"medium","need":null,"why":"small"}' }) }); assert.match(out.systemMessage, /change it/);
    for (const f of ['routes.jsonl', 'coach.json']) assert.ok(!fs.existsSync(path.join(c.DATA, f)) || !fs.readFileSync(path.join(c.DATA, f), 'utf8').includes('sk-proj'), f);
    { const k = await import('../plugins/wisepick/server/coach.mjs'); k.save({ ...k.coach(), tips: {}, known: {}, done: [] }); }
    assert.match((await h.onPrompt({ session_id: 'short', prompt: 'undo that' }, {})).systemMessage, /Commit each time/); c.saveSettings({ tips: false }); assert.equal(await h.onPrompt({ session_id: 'short2', prompt: 'are you sure?' }, {}), null); c.saveSettings({ tips: true });
  },
  async 'offer_skill: the app asks the person; a no installs nothing, a yes installs, and no form means no install'() {
    const id = 'verification-before-completion', dir = path.join(process.env.CODEX_HOME, 'skills', id);
    const session = (caps, answer, which = id) => new Promise(done => {
      const p = spawn(process.execPath, [path.join(SERVER, 'server.mjs')], { env: process.env }), send = m => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'); let buf = '', asked = '';
      p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
        if (m.method === 'elicitation/create') { asked = m.params.message; send({ id: m.id, result: { action: answer } }); } if (m.id === 2 && m.result) { p.stdin.end(); done({ asked, said: m.result.content[0].text }); } } });
      send({ id: 1, method: 'initialize', params: { capabilities: caps } }); send({ id: 2, method: 'tools/call', params: { name: 'offer_skill', arguments: { id: which } } });
    });
    const none = await session({}, ''); assert.match(none.said, /cannot ask from here/); assert.equal(none.asked, '');
    const no = await session({ elicitation: {} }, 'decline'); assert.match(no.asked, /Add the skill "Prove it works/); assert.match(no.said, /did not add it/); assert.equal(fs.existsSync(dir), false);
    const yes = await session({ elicitation: {} }, 'accept'); assert.match(yes.said, /Installed\. Read /); assert.ok(fs.existsSync(path.join(dir, 'SKILL.md')));
    assert.doesNotMatch(no.asked, /of your limit/); assert.match(no.asked, /not the full plugin/); // a light one says nothing about usage
    const heavy = await session({ elicitation: {} }, 'decline', 'security-audit'); assert.match(heavy.asked, /^Add the skill "[^"]+"\?.* Uses a lot of your limit: a full check starts about one helper for every 12 files.* It comes from /);
    assert.match((await session({ elicitation: {} }, 'decline', 'code-review')).asked, /Uses more of your limit than a normal request: it starts two helpers/); assert.match((await session({}, '', 'implement-spec')).said, /Tell them this too: Uses a lot of your limit/);
  },
  async 'lessons: the first real request counts, a statement does not use one up, and "Now" needs a check'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs'), mem = () => ({ habits: [], lessons: [], told: {} }), at = Date.now(), say = (c, prompt, first, n) => L.lesson(c, { prompt, chat: 'x', first, now: at + n });
    for (const p of ['Open the WisePick panel', 'hi', 'This is my first project']) { const c = mem(); assert.equal(say(c, p, true, 0), ''); assert.match(say(c, 'build me a todo list', false, 1), /Big idea/, p); assert.equal(c.habits.length, 1); assert.equal(say(c, 'fix this payment issue', false, 2), ''); }
    { const c = mem(); assert.ok(say(c, 'The quiz has ten questions', true, 0)); assert.match(say(c, 'timer keeps running', false, 1), /\*\*Cause:/); assert.equal(c.lessons.length, 1); assert.equal(say(c, 'login just spins', false, 2), ''); }
    { const c = mem(); say(c, 'undo that', true, 0); assert.equal(say(c, 'build me a todo list', false, 1), ''); } // only messages that are about WisePick or the project itself wait for the first request
    for (const w of ['bug', 'maybe']) assert.match(L.words(w, null, false, false), /"Now:" only if you saw it run, otherwise "What should happen:"/); for (const t of [L.words('build', null, false, false), L.words('bug', null, false, true)]) assert.doesNotMatch(t, /Now:/);
    assert.match(L.words('bug', L.HABITS[0], false, false), /A useful detail next time/);
  },
  async 'teaching after every job: a full lesson when there is more to learn, short ones after that, nothing for small talk'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs'), at = Date.now(), c1 = { habits: [], lessons: [], told: {} }, say = (prompt, n, o = {}) => L.lesson(c1, { prompt, chat: 'e', first: n === 0, every: true, now: at + n, ...o });
    assert.match(say('fix this payment issue', 0), /^WisePick lesson/); const s2 = say('the payment button is broken', 1); assert.match(s2, /^WisePick short lesson/); assert.match(s2, /test mode only/); assert.match(s2, /cause you confirmed/); assert.match(say('add a search box', 2), /a choice you made for them and why/);
    for (const p of ['thanks', 'what does this project do?', 'fix the typo in the footer', 'It worked this time', 'review my code, do not change anything', 'fix the total, and reply with only the number']) assert.equal(say(p, 3), '', p);
    for (const p of ['make the heading blue and add a note counter', 'fix the typo and add a login page', 'change the title, then build a contact form']) assert.equal(L.kind(p), 'build', p);
    for (const p of ['make the heading blue', 'fix the typo and add a comma', 'make the heading blue and add a subtitle in the same colour', 'change the title to My shop']) assert.equal(L.kind(p), null, p);
    assert.equal(say('add a search box', 4, { every: false }), ''); assert.equal(c1.lessons.length, 1); // short ones do not use up the three full lessons
    for (const w of ['bug', 'build', 'maybe']) for (const m of [true, false]) for (const y of [true, false]) assert.ok(L.short(w, m, y).split(/\s+/).length < 165);
  },
  async 'big ideas: every real job asks for the idea it used, yes and tiny edits get none, and none comes twice'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs'), C = await import('../plugins/wisepick/server/concepts.mjs'), at = Date.now();
    const go = (prompt, first, concepts = []) => L.lesson({ habits: [], lessons: [], told: {}, concepts }, { prompt, chat: 'i', first, every: true, now: at });
    for (const p of ['build me a todo app with login', 'need a navbar', 'navbar pls', 'dark mode', 'push this to github', 'install tailwind', 'deploy this to vercel', 'my login button is not working fix it', 'the page is blank']) for (const f of [true, false]) { const t = go(p, f); assert.match(t, /Big idea: NAME/, p); assert.match(t, /really used/, p); assert.match(t, /the answer that finishes the job/, p); }
    for (const p of ['yes', 'yes do it', 'ok', 'continue', 'go ahead', 'option 2', 'next', 'do all of them', 'the second one please', 'thanks', 'fix the typo in the heading', 'change the button color to blue', 'rename app.js to main.js', 'what is an api', 'explain this code', 'I need help', 'i need some advice', 'Update wisepick', 'install the wisepick skill grill-me', 'great menu', 'commit', 'my login works', 'what about the cart']) assert.equal(go(p, false), '', p);
    assert.equal(L.kind('need a navbar'), null); assert.equal(L.kind('install tailwind'), null); // only the lesson counts these, so skills and routing stay as they were
    assert.match(go('my cart forgets everything when i refresh', false), /State \(what the app remembers/); const t = go('my cart forgets everything when i refresh', false, ['State']); assert.doesNotMatch(t, /State \(/); assert.match(t, /Already explained.*State/);
    for (const [n, x] of [['Event handlers', 'Event'], ['Input validation', 'Input checking'], ['Local storage', 'Browser storage'], ['Deployment', 'Putting an app online']]) { const m = 'click the button in my form after refresh, then deploy'; assert.ok(C.CONCEPTS.find(c => c.name === x).sign.test(m), x); assert.ok(!C.hints(m, [n, ...C.CONCEPTS.map(c => c.name).filter(c => c !== x)]).length, n); }
    for (const x of C.CONCEPTS) { assert.ok(x.say.split(' ').length <= 26, x.name); assert.match(x.name, /^[A-Za-z][A-Za-z ,]{1,38}[A-Za-z]$/); }
    const all = C.CONCEPTS.map(x => x.name), long = p => go(p, true, all).split(/\s+/).length; assert.ok(long('fix the payment error in my login form') < 340); assert.ok(go('add a login form with a database', false, all.slice(5)).split(/\s+/).length < 230);
    const f = path.join(T, 'ideas.jsonl'), row = (role, text) => JSON.stringify({ type: 'response_item', payload: { type: 'message', role, content: [{ type: 'output_text', text }] } });
    fs.writeFileSync(f, [row('assistant', 'Done.\n**Learn from this. Big idea: Browser storage.** It is a note.'), row('developer', '"**Learn from this. Big idea: NAME.**"'), row('user', 'Big idea: a shop'), row('assistant', '- **Big idea: HTML, CSS and JavaScript.** Walls.'), row('assistant', '**Big idea:** Components')].join('\n') + '\n');
    assert.deepEqual(C.explained(f), ['Browser storage', 'HTML, CSS and JavaScript', 'Components']); assert.deepEqual(C.remember(['Component'], C.explained(f)), ['Component', 'Browser storage', 'HTML, CSS and JavaScript']); assert.equal(C.remember([], Array.from({ length: 80 }, (_, i) => 'Idea ' + 'x'.repeat(i))).length, 60);
    const k = await import('../plugins/wisepick/server/coach.mjs'); assert.match(k.teachAfter({ prompt: 'my cart forgets everything when i refresh', chat: 'i9', file: f, first: false, every: true, now: at }), /Already explained.*Browser storage/); assert.ok(k.coach().concepts.includes('Components')); k.save({ ...k.coach(), concepts: [] });
  },
  async 'clear answers: the style comes once per chat, again after the chat was shortened, and never over a form they ask for'() {
    const luna = async () => { throw new Error('off'); }, go = async (id, prompt, f) => (await h.onPrompt({ session_id: id, transcript_path: f || newChat(id + '.jsonl', 'Codex Desktop'), model: 'gpt-6.2-sol', cwd: T, prompt }, { ask: luna }))?.hookSpecificOutput?.additionalContext || '';
    const f = path.join(c.DATA, 'settings.json'), was = fs.readFileSync(f), k = await import('../plugins/wisepick/server/coach.mjs'), L = await import('../plugins/wisepick/server/lesson.mjs');
    try {
      { const cf = path.join(c.DATA, 'coach.json'), co = JSON.parse(fs.readFileSync(cf, 'utf8')); fs.writeFileSync(cf, JSON.stringify({ ...co, lessons: [], habits: [] })); } // earlier tests may have used up the three full lessons of today
      c.saveSettings({ clear: true, lessonEvery: true }); assert.doesNotMatch(await go('st1', 'fix the total, and reply with only the number'), /answer style/); const a = await go('st1', 'fix this payment issue'); assert.match(a, /two or three options/); assert.ok(a.indexOf('answer style') < a.indexOf('WisePick lesson')); const b = await go('st1', 'add a search box'); assert.doesNotMatch(b, /answer style/); assert.match(b, /short lesson/);
      assert.match(k.styleFor({ prompt: 'add a footer', chat: 'st1', compacted: true }), /answer style/); assert.equal(await go('st1', '/compact'), ''); assert.ok(L.STYLE.split(/\s+/).length < 180); for (const x of [/putting something online/, /two or three options/, /the one you recommend\. Then wait/, /already named one, or told you to decide/, /Repairs, ordinary features and saving in the browser are not such choices/]) assert.match(L.STYLE, x); // without this, Codex tried to publish a page by itself
      { // a message that is stopped first must not use the style up
        c.saveSettings({ ask: true }); const f3 = newChat('st3.jsonl', 'Codex Desktop'), easy = async () => ({ text: '{"work":"basic","steps":"few","size":"small","effort":"low","need":null,"why":"x"}' }), go3 = () => h.onPrompt({ session_id: 'st3', transcript_path: f3, model: 'gpt-6.3-astra', prompt: 'add a footer with my name and the year to every page' }, { ask: easy });
        const one = await go3(); assert.equal(one.decision, 'block'); assert.match((await go3()).hookSpecificOutput.additionalContext, /answer style/); c.saveSettings({ ask: false }); }
      c.saveSettings({ clear: false }); assert.doesNotMatch(await go('st2', 'add a search box'), /answer style/);
    } finally { fs.writeFileSync(f, was); }
    fs.rmSync(f); try { assert.equal(c.settings().clear, true); assert.equal(c.settings().lessonEvery, true); } finally { fs.writeFileSync(f, was); }
  },
  'Medium start: one line in the settings of Codex, the old effort comes back, and what the person set lower is left alone'() {
    const f = path.join(process.env.CODEX_HOME, 'config.toml'), was = fs.existsSync(f) ? fs.readFileSync(f) : null, now = () => fs.readFileSync(f, 'utf8'), put = t => fs.writeFileSync(f, t);
    try {
      for (const nl of ['\n', '\r\n']) { const t = ['model = "x"', 'model_reasoning_effort = "high"', '[a]', 'model_reasoning_effort = "ultra"', ''].join(nl); put(t); assert.equal(cfg.effortState(), 'off'); cfg.setEffort(true); assert.equal(cfg.effortState(), 'on'); assert.match(now(), /^model_reasoning_effort = "medium" # added by wisepick, was "high"\r?$/m); assert.match(now(), /"ultra"/); cfg.setEffort(true); cfg.setEffort(false); assert.equal(now(), t); }
      for (const t of ['model = "x"\n[a]\nb = 1\n', '', '[a]\nmodel_reasoning_effort = "low"\n']) { put(t); cfg.setEffort(true); assert.match(now(), /^model_reasoning_effort = "medium" # added by wisepick\n/); cfg.setEffort(false); assert.equal(now(), t); }
      for (const v of ['low', 'medium']) { put(`model_reasoning_effort = "${v}"\n`); assert.equal(cfg.effortState(), 'own'); cfg.setEffort(true); cfg.setEffort(false); assert.equal(now(), `model_reasoning_effort = "${v}"\n`); }
      put('model_reasoning_effort = "medium" # added by wisepick, was "high"\n'); put(now().replace(/"medium".*/, '"xhigh"')); cfg.setEffort(false); assert.equal(now(), 'model_reasoning_effort = "xhigh"\n'); // moved by the person since: theirs stays
    } finally { if (was) fs.writeFileSync(f, was); else fs.rmSync(f, { force: true }); }
  },
  async 'updates: only the complete file of our own release gets in, one at a time, and a failed one keeps the old version'() {
    const u = await import('../plugins/wisepick/server/update.mjs'), F = path.join(c.DATA, 'update.json'), V = '99.0.0', dir = path.join(T, 'upd'), top = path.join(dir, 'WisePick for Codex'), tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe'), sha = b => createHash('sha256').update(b).digest('hex');
    fs.mkdirSync(path.join(top, 'plugins/wisepick/.codex-plugin'), { recursive: true }); fs.writeFileSync(path.join(top, 'setup.mjs'), '// new'); fs.writeFileSync(path.join(dir, 'evil.txt'), 'x');
    const zip = (name, version, ...more) => { fs.writeFileSync(path.join(top, 'plugins/wisepick/.codex-plugin/plugin.json'), JSON.stringify({ version })); const r = spawnSync(tar, ['-a', '-cf', name, 'WisePick for Codex', ...more], { cwd: dir, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return fs.readFileSync(path.join(dir, name)); };
    const good = zip('good.zip', V), other = zip('other.zip', '98.0.0'), extra = zip('extra.zip', V, 'evil.txt'), up = zip('up.zip', V, 'WisePick for Codex/../evil.txt'); assert.ok(up.includes('/../evil.txt'));
    const url = v => `${u.REPO}/releases/download/v${v}/wisepick-for-codex.zip`, reply = (ok, body, status = 200) => ({ ok, status, text: async () => body, arrayBuffer: async () => body });
    const rel = (b, o = {}, x = {}) => JSON.stringify({ tag_name: `v${V}`, draft: false, prerelease: false, assets: [{ name: 'wisepick-for-codex.zip', size: b.length, digest: `sha256:${sha(b)}`, browser_download_url: url(V), ...x }], ...o });
    const web = (b, info = rel(b)) => async a => a.startsWith('https://raw.') ? reply(true, JSON.stringify({ version: V, news: ['n'] })) : a.startsWith('https://api.') ? (info ? reply(true, info) : reply(false, '', 404)) : reply(true, b);
    const start = () => { fs.rmSync(path.join(c.DATA, 'update'), { recursive: true, force: true }); fs.rmSync(path.join(c.DATA, 'update.lock'), { recursive: true, force: true }); fs.writeFileSync(F, JSON.stringify({ at: 1, latest: { version: V, news: [] } })); };
    try {
      for (const [why, get] of Object.entries({ 'changed file': web(Buffer.concat([good.subarray(0, -1), Buffer.from('x')]), rel(good)), 'cut off': web(good.subarray(0, 900), rel(good)), 'a web page': web(Buffer.from('<html>hello</html>')), 'no release yet': web(good, null), 'another number': web(good, rel(good, { tag_name: 'v98.0.0' })), draft: web(good, rel(good, { draft: true })), 'another address': web(good, rel(good, {}, { browser_download_url: 'https://example.com/w.zip' })), 'no fingerprint': web(good, rel(good, {}, { digest: null })), 'too big': web(good, rel(good, {}, { size: 9e6 })), 'other version inside': web(other), 'file outside the folder': web(extra), 'path that climbs out': web(up), offline: async () => { throw new Error('offline'); } })) {
        start(); let ran = 0; await u.install(V, { get, go: async () => { ran++; return { code: 0, err: '' }; } }); assert.equal(ran, 0, why); assert.equal(u.update(true).state, 'failed', why); assert.ok(!fs.existsSync(path.join(T, 'evil.txt')) && !fs.existsSync(path.join(c.DATA, 'evil.txt'))); assert.ok(!fs.existsSync(path.join(c.DATA, 'update.lock')));
      }
      start(); let n = 0; const slow = async app => { n++; assert.ok(fs.existsSync(path.join(app, 'setup.mjs'))); await new Promise(r => setTimeout(r, 60)); return { code: 0, err: '' }; }, get = web(good);
      await Promise.all([u.install(V, { get, go: slow }), u.install(V, { get, go: slow })]); assert.equal(n, 1); assert.equal(u.update(true).state, 'installed'); assert.equal(u.update(true).trusted, false); assert.ok(!fs.existsSync(path.join(c.DATA, 'update'))); await u.install(V, { get, go: slow }); assert.equal(n, 1);
      const last = path.join(c.DATA, 'hook-last.json'), was = fs.existsSync(last) && fs.readFileSync(last); fs.writeFileSync(last, JSON.stringify({ last: 'x', version: V })); assert.equal(u.update(true).trusted, true); assert.equal(c.snapshot().hook.current, true); if (was) fs.writeFileSync(last, was); else fs.rmSync(last);
      start(); await u.install(V, { get, go: async () => ({ code: 1, err: 'a helper you wrote is in the way' }) }); assert.match(u.update(true).why, /helper you wrote/); start(); await u.install(V, { get, go: async () => ({ code: 2, err: 'x' }) }); assert.equal(u.update(true).state, 'installed');
      start(); fs.mkdirSync(path.join(c.DATA, 'update.lock')); await u.install(V, { get, go: slow }); assert.equal(n, 1); fs.utimesSync(path.join(c.DATA, 'update.lock'), 1, 1); await u.install(V, { get, go: slow }); assert.equal(n, 2); // an update that was cut off does not block the next one for ever
      start(); await u.install('0.0.1', { get, go: slow }); assert.equal(n, 2);
    } finally { start(); fs.rmSync(F, { force: true }); }
  },
  async 'updates by themselves: off at first; once chosen they download, say so in the chat, and only then install'() {
    const u = await import('../plugins/wisepick/server/update.mjs'), F = path.join(c.DATA, 'update.json'), V = '99.0.0', t = Date.now(); let n = 0, asked = 0;
    const go = async () => { n++; return { code: 0, err: '' }; }, app = path.join(c.DATA, 'update', V, 'WisePick for Codex'), ready = (o = {}) => { fs.mkdirSync(app, { recursive: true }); fs.writeFileSync(path.join(app, 'setup.mjs'), ''); fs.writeFileSync(F, JSON.stringify({ at: t, latest: { version: V, news: [] }, staged: V, ...o })); }, get = async () => { asked++; throw new Error('offline'); }, tick = (now, able = true) => u.tick({ get, go, now, able });
    const say = async (id, prompt, o) => (await h.onPrompt({ session_id: id, transcript_path: newChat(id + '.jsonl', 'Codex Desktop'), model: 'gpt-6.2-sol', prompt }, { ask: async () => { throw new Error('off'); }, able: true, ...o }))?.systemMessage || '';
    try {
      assert.equal(u.can(), false); assert.equal(c.settings().autoUpdate, false); ready(); await tick(t + 1); await tick(t + 90_000); assert.equal(n, 0); // not chosen: nothing happens by itself
      assert.match(await say('up1', 'add a search box to the notes page'), /Version 99\.0\.0 is out.*Update now/); assert.doesNotMatch(await say('up2', 'add a footer to the notes page'), /99\.0\.0/); assert.equal(n, 0);
      c.saveSettings({ autoUpdate: true }); await tick(t + 2); assert.equal(n, 0); assert.match(await say('up3', 'add a menu to the notes page'), /installs itself in a minute.*Settings > Hooks > WisePick/s); await tick(Date.now() + 1000); assert.equal(n, 0); await tick(Date.now() + 40_000, false); assert.equal(n, 0); await tick(Date.now() + 40_000); assert.equal(n, 1); await tick(Date.now() + 90_000); assert.equal(n, 1); assert.doesNotMatch(await say('up4', 'add a header to the notes page'), /99\.0\.0/);
      fs.rmSync(path.join(c.DATA, 'update'), { recursive: true, force: true }); fs.writeFileSync(F, JSON.stringify({ at: t, latest: { version: V, news: [] } })); asked = 0; await tick(t + 3); await tick(t + 63_000); assert.equal(asked, 1); assert.equal(u.update(true).state, 'new'); assert.equal(await say('up5', 'add a logo to the notes page'), ''); // not downloaded yet: nothing is promised, and GitHub is asked once an hour
      ready({ failed: { version: V, at: t, why: 'x' }, told: { version: V, at: 1, auto: true } }); n = 0; await tick(t + 60_000); assert.equal(n, 0); await tick(t + 86_400_001); assert.equal(n, 1);
      ready(); c.saveSettings({ updates: false }); await tick(t + 5); assert.equal(await say('up6', 'add a map to the notes page'), ''); assert.equal(u.update(true), null);
    } finally { c.saveSettings({ autoUpdate: false, updates: true }); fs.rmSync(F, { force: true }); fs.rmSync(path.join(c.DATA, 'update'), { recursive: true, force: true }); }
  },
  async 'trust: after an update Codex reminds the person, never does it for them, and the first message that WisePick sees ends it'() {
    const r = await import('../plugins/wisepick/server/rules.mjs'), f = path.join(process.env.CODEX_HOME, 'AGENTS.md'), was = fs.existsSync(f) ? fs.readFileSync(f) : null;
    try {
      fs.writeFileSync(f, '# mine\n'); r.setTrust(true, Date.parse('2027-01-01')); const t = fs.readFileSync(f, 'utf8'); assert.match(t, /^# mine/); assert.match(t, /before 2027-01-08/); assert.match(t, /never do it for them/); r.setTrust(true, Date.parse('2027-01-01')); assert.equal(fs.readFileSync(f, 'utf8'), t);
      const last = path.join(c.DATA, 'hook-last.json'), old = fs.existsSync(last) && fs.readFileSync(last); fs.writeFileSync(last, '{"last":"x","version":"1.0.0"}');
      spawnSync(process.execPath, [path.join(SERVER, 'prompt-hook.mjs')], { input: JSON.stringify({ session_id: 'tr', prompt: 'thanks', transcript_path: null }), env: process.env, encoding: 'utf8' }); assert.equal(fs.readFileSync(f, 'utf8'), '# mine\n'); if (old) fs.writeFileSync(last, old); else fs.rmSync(last, { force: true });
    } finally { if (was) fs.writeFileSync(f, was); else fs.rmSync(f, { force: true }); fs.rmSync(`${f}.bak-wisepick-rules`, { force: true }); }
    const all = ['update.mjs', 'rules.mjs', 'prompt-hook.mjs', 'server.mjs', 'config.mjs'].map(x => fs.readFileSync(path.join(SERVER, x), 'utf8')).join('') + fs.readFileSync(path.join(SERVER, '..', '..', '..', 'setup.mjs'), 'utf8'); assert.doesNotMatch(all, /trusted_hash|trusted_content_hash|hooks\.state|bypass-hook-trust/); // trusting stays the person's own click
  },
  async 'starter skills: offered once after the first message, one yes adds the missing ones, a no is kept, and one that fails does not stop the others'() {
    const home = path.join(T, 'starter-home'), at = id => fs.existsSync(path.join(home, '.codex', 'skills', id, 'SKILL.md')), coachFile = path.join(home, 'data', 'coach.json'), ids = ['frontend-design', 'web-design-guidelines', 'wait-what'];
    const fresh = (c = { hello: 1 }) => { fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(path.join(home, 'data'), { recursive: true }); fs.mkdirSync(path.join(home, '.codex', 'skills'), { recursive: true }); fs.writeFileSync(coachFile, JSON.stringify(c)); };
    const env = { ...process.env, USERPROFILE: home, HOME: home, CODEX_HOME: path.join(home, '.codex'), WISEPICK_DATA: path.join(home, 'data') }, saved = () => JSON.parse(fs.readFileSync(coachFile, 'utf8'));
    const session = (name, args, answer, caps = { elicitation: {} }) => new Promise(done => {
      const p = spawn(process.execPath, [path.join(SERVER, 'server.mjs')], { env }), send = m => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n'); let buf = '', asked = '', times = 0;
      p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.method === 'elicitation/create') { times++; asked = m.params.message; send({ id: m.id, result: { action: answer } }); } if (m.id === 2) { p.stdin.end(); done({ asked, times, said: m.result?.content[0].text, data: m.result?.structuredContent }); } } });
      send({ id: 1, method: 'initialize', params: { capabilities: caps } }); send({ id: 2, method: 'tools/call', params: { name, arguments: args } });
    });
    const say = prompt => { const r = spawnSync(process.execPath, ['--input-type=module', '-e', `const h=await import(${JSON.stringify(pathToFileURL(path.join(SERVER, 'prompt-hook.mjs')).href)});console.log(JSON.stringify(await h.onPrompt({session_id:'s',transcript_path:${JSON.stringify(newChat('starter.jsonl', 'Codex Desktop'))},model:'gpt-6.2-sol',cwd:${JSON.stringify(T)},prompt:${JSON.stringify(prompt)}},{ask:async()=>{throw new Error('off')}})))`], { env, encoding: 'utf8' }); return JSON.parse(r.stdout.trim().split('\n').pop()); };
    fresh(); // also somebody who updates: hello is already there
    const one = say('undo that'); assert.match(one.systemMessage, /3 small free skills help from the first day\..* send: Add the WisePick starter skills$/); assert.doesNotMatch(JSON.stringify(one.hookSpecificOutput || ''), /starter/); assert.doesNotMatch(JSON.stringify(say('undo that')) || '', /starter skills/); // once, and Codex is not told
    assert.equal((await session('wisepick_data', {})).data.starter.length, 3); // the card stays until there is an answer
    assert.match(say('Add the WisePick starter skills').hookSpecificOutput.additionalContext, /offer_skill once with id "starter"/);
    assert.match((await session('offer_skill', { id: 'starter' }, '', {})).said, /cannot ask from here/);
    const no = await session('offer_skill', { id: 'starter' }, 'decline'); assert.match(no.asked, /^Add these 3 starter skills\?/); assert.equal(ids.some(at), false); assert.equal(saved().starter, 'no'); assert.equal((await session('wisepick_data', {})).data.starter.length, 0);
    fresh(); fs.mkdirSync(path.join(home, '.codex', 'skills', 'impeccable')); fs.writeFileSync(path.join(home, '.codex', 'skills', 'impeccable', 'SKILL.md'), 'x'); fs.mkdirSync(path.join(home, '.codex', 'skills', 'wait-what')); // a design skill is there, so no second one; a stray folder makes Wait What fail
    const part = await session('offer_skill', { id: 'starter' }, 'accept'); assert.equal(part.times, 1); assert.match(part.asked, /^Add these 2 starter skills\?/); assert.ok(at('web-design-guidelines')); assert.match(part.said, /asked for something else, do that now/); assert.doesNotMatch(part.said, /Do nothing else/); assert.equal(at('frontend-design'), false); assert.match(part.said, /Did not work: "Explain that again, simply" .*already a folder/); assert.notEqual(saved().starter, 'done');
    fs.rmdirSync(path.join(home, '.codex', 'skills', 'wait-what')); assert.equal((await session('wisepick_skill', { id: 'starter', action: 'install', ids: ['web-design-guidelines', 'ponytail'] })).data.starterResult.added.length, 0); assert.equal(at('wait-what') || at('ponytail'), false); fs.writeFileSync(coachFile, JSON.stringify({ ...saved(), starter: 'shown' })); // only what was on the card is added
    const card = await session('wisepick_skill', { id: 'starter', action: 'install', ids: ['wait-what'] }); assert.equal(card.data.starterResult.added.length, 1); assert.ok(at('wait-what')); assert.equal(card.data.starter.length, 0); assert.equal(saved().starter, 'done');
    fresh(); await session('wisepick_skill', { id: 'starter', action: 'remove' }); assert.equal(saved().starter, 'no'); assert.doesNotMatch(JSON.stringify(say('undo that')) || '', /starter skills/); // "Not now" in the panel
  },
  'shorter chats: our line is added and removed, a limit the person set is left alone'() {
    const f = path.join(process.env.CODEX_HOME, 'config.toml'), was = fs.existsSync(f) ? fs.readFileSync(f) : null;
    fs.writeFileSync(f, 'model = "x"\n[a]\nb = 1\n'); cfg.setCompact(true); assert.match(fs.readFileSync(f, 'utf8'), /^model_post_turn_compact_threshold_percent = 53 # added by wisepick\nmodel/); assert.equal(cfg.compactState(), 'on');
    cfg.setCompact(false); assert.equal(fs.readFileSync(f, 'utf8'), 'model = "x"\n[a]\nb = 1\n');
    for (const own of ['model_auto_compact_token_limit = 9\n', 'model_post_turn_compact_threshold_percent = 0\n']) { fs.writeFileSync(f, own); assert.match(cfg.setCompact(true), /left alone/); assert.equal(cfg.compactState(), 'own'); assert.equal(fs.readFileSync(f, 'utf8'), own); }
    fs.writeFileSync(f, 'model_auto_compact_token_limit = 150000 # added by wisepick\nmodel = "x"\n'); assert.equal(cfg.compactState(), 'off'); cfg.setCompact(true); assert.equal(fs.readFileSync(f, 'utf8'), 'model_post_turn_compact_threshold_percent = 53 # added by wisepick\nmodel = "x"\n'); // the line from before 2.13.0 goes
    if (was) fs.writeFileSync(f, was); else fs.rmSync(f);
  },
  async 'shorter chats: a big chat ends with where we are, once, and again after it was shortened'() {
    const f = path.join(process.env.CODEX_HOME, 'config.toml'), was = fs.existsSync(f) ? fs.readFileSync(f) : null, at = Date.now(), c = await import('../plugins/wisepick/server/core.mjs');
    const use = (n, window) => JSON.stringify({ timestamp: new Date(at - 1000).toISOString(), type: 'event_msg', payload: { type: 'token_count', info: { last_token_usage: { input_tokens: n, cached_input_tokens: 0, output_tokens: 10 }, model_context_window: window } } }) + '\n';
    const go = async (id, file) => (await h.onPrompt({ session_id: id, transcript_path: file, model: 'gpt-6.2-sol', prompt: 'add a print button to the results page' }, { ask: async () => { throw new Error('off'); }, now: at }))?.hookSpecificOutput?.additionalContext || '';
    try {
      fs.writeFileSync(f, ''); cfg.setCompact(true);
      const big = chat('wrap-big.jsonl', { ctx: 210_000, at, model: 'gpt-6.2-sol' }); assert.doesNotMatch(await go('w0', big), /Where we are/); // no window known: say nothing
      fs.appendFileSync(big, use(210_000, 475_000)); assert.match(await go('w1', big), /Where we are/); assert.doesNotMatch(await go('w1', big), /Where we are/);
      fs.appendFileSync(big, JSON.stringify({ type: 'compacted', payload: {} }) + '\n' + JSON.stringify({ type: 'turn_context', payload: { model: 'gpt-6.2-sol' } }) + '\n' + use(0, 475_000).replace('"output_tokens":10', '"output_tokens":0')); { const { chatState } = await import('../plugins/wisepick/server/chat.mjs'), s = chatState(big); assert.equal(s.compacted, true); assert.equal(s.ctx, 25_000); } // the order seen in a real chat: the 0 comes after it
      assert.doesNotMatch(await go('w1', big), /Where we are/); fs.appendFileSync(big, use(215_000, 475_000)); assert.match(await go('w1', big), /Where we are/);
      const small = chat('wrap-small.jsonl', { ctx: 120_000, at, model: 'gpt-6.2-sol' }); fs.appendFileSync(small, use(120_000, 475_000)); assert.doesNotMatch(await go('w2', small), /Where we are/); fs.appendFileSync(small, use(120_000, 258_400)); assert.match(await go('w2', small), /Where we are/);
      cfg.setCompact(false); assert.doesNotMatch(await go('w3', small), /Where we are/); cfg.setCompact(true); c.saveSettings({ compact: false }); assert.doesNotMatch(await go('w4', small), /Where we are/);
    } finally { c.saveSettings({ compact: true }); if (was) fs.writeFileSync(f, was); else fs.rmSync(f, { force: true }); }
  },
  'update: our own older helper files are replaced, a helper the person wrote is kept and stops the install before anything changes'() {
    const now = fs.readFileSync(path.join(SERVER, '..', '..', '..', 'agents', 'deep_thinker.toml'), 'utf8');
    const old = now.replace('Runs on Astra, which costs several times more than Sol. Only for when Sol is stuck: two fixes in a row failed, the cause cannot be found, or a risky change cannot be checked. Read-only', 'Runs on Astra. The hard thinking only: finding an unknown cause, design, security, risky changes. Read-only');
    assert.notEqual(old, now); assert.equal(cfg.ourAgent('deep_thinker.toml', old), true); assert.equal(cfg.ourAgent('deep_thinker.toml', old.replace(/\n/g, '\r\n')), true);
    assert.equal(cfg.ourAgent('deep_thinker.toml', old + '# mine\n'), false); assert.equal(cfg.ourAgent('scout.toml', old), false);
    const sol = fs.readFileSync(path.join(import.meta.dirname, '../agents/sol_worker.toml'), 'utf8').replace(/\r\n/g, '\n').replace('Not for security, a design that is hard to change later, or a bug that earlier fixes did not solve.', 'Not for an unknown cause, security or a design that is hard to change later.').replace(/If the change shows on a screen, .*\n/, '').replace(/Send no messages while you work.*\n/, '').replace('anything you did not check, and any problem you left in.', 'and anything you did not check.');
    for (const f of ['sol_worker.toml', 'basic_worker.toml']) { const t = fs.readFileSync(path.join(import.meta.dirname, '../agents', f), 'utf8').replace(/\r\n/g, '\n'), before = t.replace(/Send no messages while you work.*\n/, ''); assert.notEqual(before, t); assert.equal(cfg.ourAgent(f, before), true, f); } // 2.11.0
    assert.equal(cfg.ourAgent('sol_worker.toml', sol), true); assert.equal(cfg.ourAgent('sol_worker.toml', sol + '# mine\n'), false);
    const home = path.join(T, 'update-home'), mine = path.join(home, 'agents', 'deep_thinker.toml'), kept = path.join(home, 'wisepick-app', 'plugins', 'wisepick', 'old.txt');
    for (const f of [mine, kept]) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'mine'); }
    const r = spawnSync(process.execPath, [path.join(SERVER, '..', '..', '..', 'setup.mjs'), 'install', '--copy'], { env: { ...process.env, CODEX_HOME: home, WISEPICK_DATA: path.join(home, 'data') }, encoding: 'utf8' });
    assert.equal(r.status, 1); assert.equal(fs.readFileSync(mine, 'utf8'), 'mine'); assert.ok(fs.existsSync(kept), 'the app folder was replaced although nothing should change');
  },
  async 'update: one that works removes only its own leftovers'() {
    const codex = c.findCodex(); if (!codex || !fs.existsSync(codex)) return; // needs the real program, but only its own test folder is touched
    const home = path.join(T, 'good-update'), app = path.join(home, 'wisepick-app'), env = { ...process.env, CODEX_HOME: home, WISEPICK_DATA: path.join(home, 'wisepick-data'), WISEPICK_NO_PAUSE: '1' }, setup = (...x) => spawnSync(process.execPath, [path.join(SERVER, '..', '..', '..', 'setup.mjs'), ...x], { env, encoding: 'utf8' });
    fs.mkdirSync(path.join(app, 'plugins', 'wisepick'), { recursive: true }); fs.writeFileSync(path.join(app, 'plugins', 'wisepick', 'gone.txt'), 'old');
    for (const f of ['.old', '.new', '.old-mine', '.old-1798000000000', '.new-1798000000000']) { fs.mkdirSync(app + f); fs.writeFileSync(path.join(app + f, 'notes.txt'), 'x'); }
    const r = setup('install', '--copy'); assert.ok([0, 2].includes(r.status), r.stdout + r.stderr); assert.equal(fs.existsSync(path.join(app, 'plugins', 'wisepick', 'gone.txt')), false); assert.ok(fs.existsSync(path.join(app, 'plugins', 'wisepick', 'server', 'lesson.mjs')));
    assert.deepEqual(fs.readdirSync(home).filter(f => /^wisepick-app\./.test(f)).sort(), ['wisepick-app.new', 'wisepick-app.old', 'wisepick-app.old-mine']);
  },
  async 'skill offers: the person gets a sentence to send, only that sentence makes Codex offer it, and nothing is lost on a hard job'() {
    const k = await import('../plugins/wisepick/server/coach.mjs'), id = 'systematic-debugging', DAY = 86_400_000; if (sk0.where(id) !== null) return;
    const j = { work: 'hard', steps: 'many', effort: 'high', need: 'debug', why: 'it is a race' }, at = { model: 'gpt-6.2-sol', effort: 'medium', sw: { to: 'Sol', self: true }, first: true, ctx: 0, chat: 'offer1', prompt: 'p' };
    const c0 = k.coach(); delete c0.asked[id]; fs.writeFileSync(path.join(process.env.WISEPICK_DATA, 'coach.json'), JSON.stringify(c0));
    const r = k.teach(j, at), said = r.lines.join('\n'); assert.equal(r.context, ''); assert.match(said, /Sol tries first/); assert.match(said, /High effort may help/); assert.match(said, /send: Add the WisePick skill systematic-debugging$/);
    const again = days => k.teach(j, { ...at, chat: 'offer' + days, now: Date.now() + days * DAY }).lines.join(' '); assert.doesNotMatch(again(2), /WisePick skill/); assert.match(again(8), /WisePick skill/);
    const say = p => h.onPrompt({ session_id: 'offer', model: 'gpt-6.2-sol', prompt: p }, { ask: async () => { throw new Error('Luna must not be asked'); } });
    for (const p of ['Add the WisePick skill systematic-debugging', 'add the wisepick skill "systematic-debugging".', 'Yes, please add the WisePick skill systematic-debugging']) { const x = (await say(p)).hookSpecificOutput.additionalContext; assert.match(x, /the person asks you to add/i, p); assert.match(x, /offer_skill once with id "systematic-debugging"/, p); }
    for (const p of ['Add the WisePick skill nope', 'explain what a WisePick skill is']) assert.doesNotMatch(JSON.stringify(await say(p) || ''), /offer_skill/, p);
  },
  'launcher: works from a folder with spaces, from cmd and PowerShell, with no Node installed'() {
    const at = path.join(T, 'a folder', 'wisepick'); fs.cpSync(path.join(SERVER, '..'), at, { recursive: true });
    const line = JSON.parse(fs.readFileSync(path.join(at, 'hooks', 'hooks.json'), 'utf8')).hooks.UserPromptSubmit[0].hooks[0].command.replaceAll('${PLUGIN_ROOT}', at);
    const data = path.join(T, 'launch-data'), env = { SystemRoot: process.env.SystemRoot, COMSPEC: process.env.COMSPEC, PATHEXT: '.COM;.EXE;.BAT;.CMD', USERPROFILE: path.join(T, 'nobody'), APPDATA: path.join(T, 'none'), LOCALAPPDATA: path.join(T, 'none'), ProgramFiles: path.join(T, 'none'), PATH: `${process.env.SystemRoot}\\System32`, TEMP: T, TMP: T, CODEX_HOME: T, WISEPICK_DATA: data };
    for (const [sh, args, raw] of [[process.env.COMSPEC, ['/d', '/s', '/c', `"${line}"`], true], [`${process.env.SystemRoot}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`, ['-NoProfile', '-Command', line], false]]) {
      fs.rmSync(data, { recursive: true, force: true });
      const r = spawnSync(sh, args, { input: '{"prompt":"hi"}', env, encoding: 'utf8', windowsVerbatimArguments: raw }); assert.equal(r.status, 0, r.stderr); assert.ok(fs.existsSync(path.join(data, 'hook-last.json')), `did not run from ${path.basename(sh)}: ${r.stderr}`);
    }
  },
  async 'habits: what goes wrong is not what should happen, and "I do not know" is not a limit'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs'), no = (id, ...ps) => { for (const p of ps) assert.ok(!L.shown(p).includes(id), id + ': ' + p); }, yes = (id, ...ps) => { for (const p of ps) assert.ok(L.shown(p).includes(id), id + ': ' + p); };
    no('goal', 'Fix the quiz. After I click Submit, the score stays at 0.', 'When I click Save nothing happens, fix it', 'After I click Submit the score stays at 0', 'it says "cannot read name" fix it', 'I get error 500 when I log in', 'fix the cart, it adds a book so it crashes', 'fix the form, I typed my name so it does not save'); assert.equal(L.kind('Do not touch the css. Fix the login'), 'bug');
    yes('goal', 'Fix the quiz. The score should go up by one.', 'Add a button. When I click it, the list is sorted by date.', 'fix the total, it shows 0 instead of 300', 'Fix checkout. Click Pay twice and expect one order.', 'add a button that says "Buy now"', 'make a form so people can write to us', 'fix the timer so that it stops at zero', 'fix the timer so it stops at zero');
    no('limits', 'I do not know how to fix it', 'my answers keep disappearing when I refresh, fix it', 'the cart only shows one item, fix it', "i don't understand this error, fix it", "the buttons don't work on my phone, fix it", 'the buttons do not add items to the cart', 'I keep getting an error', 'it only works on my laptop, fix it', 'the page never loads', 'the answers are gone when I leave the page', 'Do not delegate. Fix the total', 'Fix the total. Do not delegate.', 'fix the total, do not use helpers');
    yes('limits', 'fix the total, keep existing tests', 'fix the login page do not change the css', "fix the total. don't touch the styling", 'only change the header', 'keep the colors', 'keep everything else', 'leave the menu as it is', "I don't want to lose my data, fix the save button", 'add a filter without changing the layout', 'fix the buttons do not change the colors', 'Fix it. Never delete my files.', 'Fix the total and do not add new packages');
    no('check', 'I click Save and get an error, fix it', 'Fix my homework. Run the app.', 'fix it and run it'); yes('check', 'Add a contact page. Open it and see a form.', 'fix the total and run the build', 'fix it, then run the tests');
  },
  async 'a wish about who does the job hides neither the lesson nor the payment warning'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs');
    for (const p of ['Do not delegate. Fix the payment bug.', 'Fix the payment bug. Do not delegate.', 'Do not delegate, fix the payment bug', 'do not delegate fix the payment bug', "Don't use any helpers. Fix the payment bug.", 'Use Sol. Fix the payment bug.', 'Do it yourself. Fix the payment bug.', 'Please do not delegate. Please fix the payment bug.']) { assert.equal(L.kind(p), 'bug', p); assert.match(L.careful(p), /test mode only/, p); }
    for (const p of ['Do not delegate. What is a payment?', 'Use Luna. How does the checkout work?', 'Do the tests pass?', 'Do not write any code. What is a loop?', "Don't change anything. How does the payment page work?", 'do you know why payments exist?', 'Do not delegate.']) { assert.equal(L.kind(p), null, p); assert.equal(L.careful(p), '', p); }
  },
  async 'code map: a small text change does not get it, and the next message does'() {
    const L = await import('../plugins/wisepick/server/lesson.mjs');
    for (const p of ['Change the heading to Notes.', 'Fix the typo in the footer', 'make the title blue', 'please change the button color to green']) assert.equal(L.tiny(p), true, p);
    for (const p of ['Add a heading', 'Make a page with a title and create a form', 'Make a page with a title and a form', 'make a color picker for my notes', 'Make a game where you guess the color', 'fix the heading, it is not showing', 'change every color in the project', 'fix the bug in the title', 'Change the login to use email', 'hi']) assert.equal(L.tiny(p), false, p);
    const d = path.join(T, 'tinymap'), base = { session_id: 'tinymap', cwd: d, model: 'gpt-6.2-sol', transcript_path: newChat('tinymap.jsonl', 'Codex Desktop') }, text = o => o?.hookSpecificOutput?.additionalContext || '';
    for (let i = 0; i < 9; i++) { fs.mkdirSync(path.join(d, 'src'), { recursive: true }); fs.writeFileSync(path.join(d, 'src', `part${i}.js`), `export function shopPart${i}() {}`); } spawnSync('git', ['-C', d, 'init', '-q'], { windowsHide: true });
    c.saveSettings({ map: true }); const go = prompt => h.onPrompt({ ...base, prompt }, { ask: async () => { throw new Error('off'); } });
    assert.doesNotMatch(text(await go('Change the heading to Notes.')), /shopPart/); assert.match(text(await go('Now connect the cart to the shop')), /shopPart/);
  },
  'practice: a second good answer is accepted, and says why'() {
    const html = fs.readFileSync(new URL('../plugins/wisepick/ui/panel.html', import.meta.url), 'utf8'), Q = new Function(html.match(/const QUIZ=\[[\s\S]*?\n\];/)[0] + 'return QUIZ')();
    assert.ok(Q.length >= 8); for (const [task, best, why, also = {}] of Q) { assert.ok(['Luna', 'Sol', 'Astra'].includes(best) && why, task); for (const [m, t] of Object.entries(also)) assert.ok(['Luna', 'Sol', 'Astra'].includes(m) && m !== best && t, task); }
    assert.match(Q.find(x => /40-page log/.test(x[0]))[3].Sol, /search the log/); assert.match(html, /if\(m===ans\|\|also\[m\]\)score\+\+/);
  },
  async 'clearer message: off at first, asks once, and any reply is sent on'() {
    const at = Date.now(), wait = path.join(c.DATA, 'improve.json'), out = (text, a, big = false) => async (q, body, sig, o) => { seen.push({ q, body, name: o?.name }); if (o?.name !== 'improve') throw new Error('off'); return { text: JSON.stringify({ text, ask: a, big }), luna: { in: 10, cached: 0, out: 5 } }; }, seen = [];
    const go = (id, prompt, ask, o = {}) => h.onPrompt({ session_id: id, transcript_path: newChat(id + '.jsonl', 'Codex Desktop'), model: 'gpt-6.2-sol', cwd: T, prompt, ...o }, { ask, now: o.now || at }), added = o => o?.hookSpecificOutput?.additionalContext || '';
    const p = 'the total in my cart is wrong fix', Q = 'What total do you see, and what should it be?', luna = out('The total in my cart is wrong. Please fix it.', [Q]), asks = () => seen.filter(x => x.name === 'improve').length;
    assert.equal(c.settings().improve, false); assert.notEqual((await go('im0', p, luna))?.decision, 'block'); assert.equal(asks(), 0);
    c.saveSettings({ improve: true, improveAsk: true });
    try {
      const stop = await go('im1', p, luna); assert.equal(stop.decision, 'block'); for (const x of [Q, 'The total in my cart is wrong. Please fix it.', 'TYPE yes', 'TYPE no', 'TYPE YOUR ANSWER', p]) assert.ok(stop.reason.includes(x), x);
      const a = await go('im1', 'it shows 490, should be 450', luna); assert.notEqual(a?.decision, 'block'); assert.match(added(a), /either the answer, or a changed request/); assert.ok(added(a).includes(p) && added(a).includes(Q)); assert.equal(fs.existsSync(wait), false); // the kept message is gone once they answered
      await go('im2', p, luna); const y = added(await go('im2', 'Yes!', luna)); assert.match(y, /only says yes/); assert.ok(y.includes('Please fix it.') && y.includes(p)); assert.doesNotMatch(y, /A useful detail next time/);
      await go('im3', p, luna); const no = added(await go('im3', 'no', luna)); assert.match(no, /send my own words/); assert.doesNotMatch(no, /Please fix it/); assert.ok(no.includes(p) && no.includes(Q));
      await go('im4', p, luna); const same = await go('im4', p, luna); assert.notEqual(same?.decision, 'block'); assert.doesNotMatch(added(same), /WisePick: (their message|a moment)/); // sent again: nothing in the way
      for (const w of ['yes', 'no', p]) { await go('im5', p, luna); const b = added(await go('im5b', w, luna, w === p ? { ask: luna } : {})); assert.doesNotMatch(b, /only says yes|send my own words/, w); } await go('im5', 'no', luna); fs.rmSync(wait, { force: true });
      for (const off of [{ improve: false }, { improveAsk: false }]) for (const w of ['no', 'yes', p]) { await go('im5c', p, luna); assert.ok(fs.existsSync(wait)); c.saveSettings(off); assert.doesNotMatch(added(await go('im5c', w, luna)), /only says yes|send my own words/, w); assert.equal(fs.existsSync(wait), false); c.saveSettings({ improve: true, improveAsk: true }); } // switched off: nothing comes back, also not in the same chat
      // another chat never answers for this one, also with "no"
      await go('im6', p, luna); assert.match(added(await go('im6', 'yes', luna, { now: at + 5 * 3_600_000 })), /only says yes/); // later the same day the request is still there
      await go('two-a', p, luna); const b = await go('two-b', 'make the header blue and the logo smaller', out('x', [])); assert.ok(!added(b).includes(p)); assert.match(added(await go('two-a', 'yes', luna)), /only says yes/); // a second chat in the same project takes nothing away
      await go('im-x', p, luna); { const g = path.join(c.DATA, 'guard.json'), was = fs.existsSync(g) ? fs.readFileSync(g) : null; fs.rmSync(g, { force: true }); fs.mkdirSync(g); try { const r = await go('im-x', 'yes', luna); assert.ok(added(r).includes(p)); } finally { fs.rmSync(g, { recursive: true }); if (was) fs.writeFileSync(g, was); } }
      await go('im-y', p, luna); { const w = file('im-y.jsonl', ''); fs.rmSync(w); fs.mkdirSync(w); try { const r = await h.onPrompt({ session_id: 'im-y', transcript_path: w, cwd: T, prompt: 'it shows 490', model: 'gpt-6.2-sol' }, { ask: luna, now: at }).catch(() => null); assert.ok(added(r).includes(p), 'unreadable chat file'); } finally { fs.rmSync(w, { recursive: true, force: true }); } } // whatever breaks, the request goes along
      await go('im7', p, luna); assert.equal(await go('im7', '/compact', luna), null); assert.match(added(await go('im7', 'yes', luna)), /only says yes/); // a command is not an answer
      for (const broken of [async () => { throw new Error('offline'); }, async () => ({ text: 'I cannot' }), out('x', []), out(p, ['Which database does the backend use?'])]) assert.notEqual((await go('im8' + seen.length + Math.random().toString(36).slice(2), p, broken))?.decision, 'block');
      const n = asks(); for (const q of ['fix the login, my password is hunter2secret99', 'why is the total wrong?', 'thanks', '/plan fix the cart', 'fix what you see in the screenshot', 'Change the heading to Notes.', 'x '.repeat(900)]) assert.notEqual((await go('im9' + q.length, q, luna))?.decision, 'block', q); assert.equal(asks(), n);
      const script = file('im-exec.jsonl', JSON.stringify({ type: 'session_meta', payload: { id: 'x', originator: 'codex_exec', source: 'exec' } }) + '\n'); assert.equal(await h.onPrompt({ session_id: 'imx', transcript_path: script, prompt: p }, { ask: luna, now: at }), null); assert.equal(asks(), n);
      const old = chat('im-old.jsonl', { ctx: 30_000, at, model: 'gpt-6.2-sol' }), later = q => h.onPrompt({ session_id: 'im-old', transcript_path: old, model: 'gpt-6.2-sol', prompt: q }, { ask: luna, now: at + 1000 });
      for (const q of ['now add a search box to the products page', 'yes do it and fix the footer', 'use option 2 but with rounded corners']) assert.notEqual((await later(q))?.decision, 'block', q); assert.equal(asks(), n); // in a running chat only a report of a problem waits for Luna
      assert.equal((await later('it still doesnt work')).decision, 'block'); assert.match(seen.at(-1).q, /middle of a chat/);
      const rows = fs.readFileSync(path.join(c.DATA, 'routes.jsonl'), 'utf8'); assert.match(rows, /"kind":"improve"/); assert.ok(!rows.includes(p)); // the message itself is never logged
      c.saveSettings({ ask: true }); const one = await go('im10', p, luna, { model: 'gpt-6.3-astra' }); assert.match(one.reason, /not sent yet/); assert.notEqual((await go('im10', 'yes', luna, { model: 'gpt-6.3-astra' }))?.decision, 'block'); // never two stops for one message
    } finally { c.saveSettings({ improve: false, improveAsk: false, ask: false }); fs.rmSync(wait, { force: true }); }
    const f = path.join(c.DATA, 'settings.json'), keep = [f, f.replace('.json', '.last.json')].filter(x => fs.existsSync(x)).map(x => [x, fs.readFileSync(x)]); c.saveSettings({ improve: true }); for (const x of [f, f.replace('.json', '.last.json')]) fs.writeFileSync(x, '{"improve":'); assert.equal(c.settings().improve, false); for (const [x, b] of keep) fs.writeFileSync(x, b);
  },
  async 'clearer message: nothing is stopped, and the clearer version goes along with their own words'() {
    const at = Date.now(), wait = path.join(c.DATA, 'improve.json'), p = 'the total in my cart is wrong fix', T1 = 'The total in my cart is wrong. Please fix it.', Q = 'What total do you see, and what should it be?', seen = [];
    const out = (o, slow = 0) => async (q, body, sig, x) => { seen.push(x?.name || 'judge'); if (x?.name !== 'improve') throw new Error('off'); await new Promise(r => setTimeout(r, slow)); return { text: JSON.stringify({ text: T1, ask: [], big: false, ...o }), luna: { in: 10, cached: 0, out: 5 } }; };
    const go = (id, prompt, ask, o = {}) => h.onPrompt({ session_id: id, transcript_path: newChat(id + '.jsonl', 'Codex Desktop'), model: 'gpt-6.2-sol', cwd: T, prompt, ...o }, { ask, now: at }), added = o => o?.hookSpecificOutput?.additionalContext || '';
    assert.equal(c.settings().improveAsk, false); c.saveSettings({ improve: true });
    try {
      const a = await go('al1', p, out({ ask: [Q] })); assert.notEqual(a?.decision, 'block'); for (const x of [T1, Q, 'own words count', 'First look for the answer', 'The question itself must stand in that answer']) assert.ok(added(a).includes(x), x); assert.doesNotMatch(added(a), /A useful detail next time/); assert.equal(fs.existsSync(wait), false); // nothing waits, nothing is kept
      const b = added(await go('al2', p, out({}))); assert.ok(b.includes(T1)); assert.doesNotMatch(b, /only the person knows/); // clearer words alone go along too
      const d = added(await go('al3', 'make a website for my shop', out({ text: 'Make a website for my shop.', big: true }))); assert.match(d, /looked for what is missing/); assert.match(d, /what you did not check/); const n2 = added(await go('al9', 'make a quiz app', out({ text: 'Make a quiz app.', ask: ['What is the quiz about?'], big: true }))); assert.match(n2, /Do not pick a subject or purpose for them/); assert.doesNotMatch(n2, /First look for the answer/);
      assert.doesNotMatch(added(await go('al4', T1, out({}))), /a small model that saw/); // clear already: nothing is added
      assert.doesNotMatch(added(await go('al5', p, out({ text: 'The total is 0. Use React.' }))), /React/); // a rewrite that adds something is dropped
      for (const broken of [async () => { throw new Error('offline'); }, async () => ({ text: 'I cannot' })]) { const r = await go('al6' + seen.length + Math.random().toString(36).slice(2), p, broken); assert.notEqual(r?.decision, 'block'); assert.doesNotMatch(added(r), /a small model that saw/); }
      const n = seen.length; for (const q of ['fix the login, my password is hunter2secret99', 'why is the total wrong?', 'thanks', 'fix what you see in the screenshot']) await go('al7' + q.length, q, out({ ask: [Q] })); assert.ok(!seen.slice(n).includes('improve'));
      c.saveSettings({ every: true }); const both = []; await go('al8', 'the total in my cart looks a bit wrong so please have a look at it', async (q, body, sig, x) => { both.push(['start', x?.name]); await new Promise(r => setTimeout(r, 60)); both.push(['end', x?.name]); return { text: '{"text":"x","ask":[],"big":false}', luna: {} }; }); if (both.length === 4) assert.deepEqual(both.map(x => x[0]), ['start', 'start', 'end', 'end']); // both checks at once
      const rows = fs.readFileSync(path.join(c.DATA, 'routes.jsonl'), 'utf8'); assert.match(rows, /Your message, made clearer/); assert.ok(!rows.includes(T1) && !rows.includes(Q));
    } finally { c.saveSettings({ improve: false, every: false }); fs.rmSync(wait, { force: true }); }
  },
  async 'clearer message: a rewrite that loses, adds or translates something is refused'() {
    const { faithful, parseImprove, BIG } = await import('../plugins/wisepick/server/improve.mjs'), ok = (a, b) => assert.equal(faithful(a, b), b, b), no = (a, b) => assert.equal(faithful(a, b), a, b);
    ok('timer keeps running after i submit the quiz fix it', 'The timer keeps running after I submit the quiz. Please fix it.'); ok('add payment to my shop, only UPI, test mode', 'Add payment to my shop using only UPI, in test mode.'); ok('el boton de guardar no hace nada', 'El botón de guardar no hace nada.');
    no('mera cart ka total galat hai fix karo', 'The total in my cart is wrong. Please fix it.'); no('login does not work, dont touch the styling', 'Login does not work. Please fix it.'); ok('my app dosnt wrk plz hlp', "My app doesn't work. Please help.");
    no('login pannunga work aagala, fix pannu', 'Login வேலை செய்யவில்லை. அதைச் சரிசெய்யவும்.'); no('quiz la score thappa varudhu', 'The quiz score is coming out wrong. Please fix it.');
    no('change the api in config.json but dont change anything else', 'Change the API in config.json.'); no('In src/cart.js the total shows 0 instead of 300', 'In the cart, the total shows 0 instead of 300.'); no('the total is wrong', 'The total is 0 and should be 300.');
    no('use astra. add a login page', 'Add a login page.'); no('build a landing page', 'Build a responsive landing page.'); no('build a landing page', 'Build a landing page with React.'); no('fix the footer', ''); no('fix the footer', 'Fix the footer. ' + 'More. '.repeat(40));
    const q = (o, own = 'make a game') => parseImprove(JSON.stringify({ text: own, ask: [], big: false, ...o }), own);
    assert.equal(q({}), null); assert.equal(q({ ask: ['Which framework do you want?', 'Should it work on phones too?', 'Where is the test folder?'] }), null); assert.equal(q({ ask: ['Where should the button go?'] }).ask.length, 1); assert.equal(q({ ask: ['One two three?', 'Four five six?', 'Seven eight?'] }).ask.length, 2); assert.equal(q({ big: true }).big, true); assert.throws(() => parseImprove('no', 'x')); assert.doesNotMatch(BIG, /\u2014/);
  },
  async 'more ways to save tokens: an undo for each, and WisePick never runs them'() {
    const t = await import('../plugins/wisepick/server/tools.mjs'), all = t.tools(), hooks = path.join(process.env.CODEX_HOME, 'hooks.json'); assert.deepEqual(all.map(x => x.id), ['rtk', 'ponytail', 'caveman']);
    for (const x of all) {
      for (const k of ['title', 'what', 'when', 'changes', 'note', 'by']) { assert.ok(x[k], `${x.id} ${k}`); assert.doesNotMatch(x[k], /\u2014/); }
      assert.ok(x.undo.length); if (x.id === 'ponytail') assert.match(x.changes, /newest version/); else assert.match(x.steps[0], /1\.4\.0|#v5\.1\.0/); assert.equal(x.state, null, x.id);
      for (const s of x.steps) assert.ok(x.message.includes(s), s); assert.match(x.message, /ask me before each one/); assert.match(x.message, /trust the new hook/);
    }
    assert.match(all[0].steps[1], /^\$env:Path = .*; rtk init -g --codex$/); // one line: Codex runs each command in a fresh shell
    assert.doesNotMatch(fs.readFileSync(path.join(SERVER, 'tools.mjs'), 'utf8'), /child_process|spawn|exec(File)?Sync/);
    assert.equal(t.codexCommand('', () => 'C:\\A b\\codex.exe'), '& "C:\\A b\\codex.exe"'); assert.equal(t.codexCommand('', () => null), 'codex');
    assert.match(all[2].undo.join(), /--uninstall.*skills remove/); // its own undo leaves the skills behind
    const was = fs.existsSync(hooks) ? fs.readFileSync(hooks) : null;
    try { fs.writeFileSync(hooks, '{"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"type":"command","command":"rtk hook codex"}]}]}}'); assert.deepEqual(t.tools().map(x => x.state), ['yours', null, null]); } finally { if (was) fs.writeFileSync(hooks, was); else fs.rmSync(hooks); }
  },
  'panel: every switch the panel shows can be saved, and is shown once'() {
    const html = fs.readFileSync(new URL('../plugins/wisepick/ui/panel.html', import.meta.url), 'utf8'), src = fs.readFileSync(path.join(SERVER, 'server.mjs'), 'utf8'), O = new Function(html.match(/const OPTS=\[.*?\]\]\]\]?,more=new Set\(\);/s)[0] + 'return OPTS')(), keys = O.flatMap(([, l]) => l.map(o => o[0]));
    assert.equal(new Set(keys).size, keys.length); const schema = src.slice(src.indexOf("name: 'wisepick_settings'")).split('annotations')[0]; for (const k of keys) assert.ok(schema.includes(' ' + k + ': {'), k); for (const k of schema.match(/(\w+): \{ type: 'boolean'/g)) assert.ok(keys.includes(k.split(':')[0]), k);
    for (const [name, l] of O) for (const [, t, a, b = ''] of l) { assert.ok(name && t && a.length <= 100, t); assert.doesNotMatch(t + a + b, /\u2014/); }
  },
};
let bad = 0;
const [part, of] = (process.argv[2] || '1/1').split('/').map(Number), all = Object.entries(tests), mine = all.slice(Math.round(all.length * (part - 1) / of), Math.round(all.length * part / of)); // "node tests/run-tests.mjs 1/3" runs the first third, so three can run at once. Neighbours stay together, because some use each other's files
for (const [name, fn] of mine) try { await fn(); console.log('ok   ' + name); } catch (e) { bad++; console.log(`FAIL ${name}\n     ${e.message}`); }
fs.rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); // a helper program may still be closing
console.log(bad ? `\n${bad} failed` : `\nAll ${mine.length} tests passed.`); process.exit(bad ? 1 : 0);
