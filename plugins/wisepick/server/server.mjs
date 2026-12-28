// WisePick MCP server (stdio). `node server.mjs --web` serves the same panel, read-only, on this computer.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { forgetWaiting } from './improve.mjs';
import { VERSION, noteRoute, saveSettings, smartRead, snapshot as base, usageToday } from './core.mjs';
import { coach, declined, learned, starterAnswer, starterCard } from './coach.mjs';
import { EXPLORE } from './tips.mjs';
import { HABITS } from './lesson.mjs';
import { compactState, effortState, setCompact, setEffort } from './config.mjs';
import { rulesState, setHelpers, setRules } from './rules.mjs';
import { can, check, help, install as installUpdate, tick, update } from './update.mjs';
import { brings, catalog, count, find, hint, install, installStarters, remove, setup, starters, usage, where } from './skills.mjs';
import { tools } from './tools.mjs';
import { starter, writeHandoff } from './chat.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.join(HERE, '..', 'ui', 'panel.html');
const URI = 'ui://wisepick/panel-v3.html';
const MIME = 'text/html;profile=mcp-app';
const PAGE = fs.readFileSync(PANEL, 'utf8'), html = () => PAGE; // read at the start: an update takes these files away while this still runs

const snapshot = () => { const c = coach(); return { ...base(), skills: catalog(), starter: starterCard(c), tools: tools(), coach: { habits: HABITS.map(h => ({ id: h.id, title: h.title, say: h.say, has: c.habits.slice(-6).map(x => x.has.includes(h.id)) })), lessons: c.lessons.length, done: c.done, practice: c.practice, suggest: c.suggest }, explore: EXPLORE, compact: compactState(), medium: effortState(), rules: rulesState(), update: update(), help: help() }; };

const TOOLS = [
  {
    name: 'offer_skill', title: 'Offer a skill',
    description: 'Asks the person whether to install one skill from WisePick\'s checked list, and installs it only if they say yes. Call it only after the person asked for that skill by name.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Id of the skill the person asked for, or "starter" for the starter skills' } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  {
    name: 'smart_read', title: 'Luna reads a file',
    description: 'Read a big text file or log cheaply. Luna, a small helper model, reads the whole file and returns short notes with line numbers that answer your question. Use it instead of printing a file over about 200 lines. Small files come back as exact text. For a few known lines, read those lines directly instead. It takes 10 to 60 seconds: call it once and await it with a long yield (yield_time_ms 60000 in code mode). Do not poll, because every check re-sends the whole chat.',
    inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'Absolute path of the file' }, question: { type: 'string', description: 'What you need to know from it. Be specific.' } }, required: ['path', 'question'], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: 'open_wisepick', title: 'WisePick',
    description: 'Open the WisePick panel: what Luna read, what came back, tokens kept out of the chat, and which model did what today. Use when the person asks to see savings or how WisePick is working.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: URI, visibility: ['model', 'app'] }, 'ui/resourceUri': URI, 'openai/ui': { entrypoints: [{ type: 'thread' }, { type: 'global' }], preferredModelDisplayMode: 'fullscreen' } },
  },
  {
    name: 'wisepick_data', title: 'WisePick panel data', description: 'Data for the WisePick panel.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }, _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'wisepick_settings', title: 'WisePick settings', description: 'Changes a WisePick setting from its panel.',
    inputSchema: { type: 'object', properties: { reader: { type: 'boolean' }, router: { type: 'boolean' }, coach: { type: 'boolean' }, tips: { type: 'boolean' }, lesson: { type: 'boolean' }, lessonEvery: { type: 'boolean' }, clear: { type: 'boolean' }, improve: { type: 'boolean' }, improveAsk: { type: 'boolean' }, ask: { type: 'boolean' }, every: { type: 'boolean' }, auto: { type: 'boolean' }, rules: { type: 'boolean' }, map: { type: 'boolean' }, updates: { type: 'boolean' }, autoUpdate: { type: 'boolean' }, useSkills: { type: 'boolean' }, compact: { type: 'boolean' }, medium: { type: 'boolean' }, minTokens: { type: 'integer', minimum: 1000, maximum: 50000 } }, additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }, _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'wisepick_handoff', title: 'Write a handoff', description: 'Luna writes a handoff of one of today\'s chats, for the WisePick panel.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false }, _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'wisepick_skill', title: 'Add or remove a skill', description: 'The Add and Remove buttons in the WisePick panel.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, action: { enum: ['install', 'remove'] }, ids: { type: 'array', items: { type: 'string' } } }, required: ['id', 'action'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }, _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'wisepick_update', title: 'Update WisePick', description: 'The Update button in the WisePick panel.',
    inputSchema: { type: 'object', properties: { always: { type: 'boolean' } }, additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }, _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'wisepick_learn', title: 'Save learning progress', description: 'Remembers opened cards and the practice score in the WisePick panel.',
    inputSchema: { type: 'object', properties: { lesson: { type: 'string' }, practice: { type: 'object', properties: { right: { type: 'integer' }, of: { type: 'integer' } } } }, additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false }, _meta: { ui: { visibility: ['app'] } },
  },
];

// Asks the person through the app's own yes/no form. The model cannot answer it.
let canAsk = false, asked = 0; const answers = new Map();
function ask(message, signal) {
  return new Promise((resolve, reject) => {
    const id = `wisepick-${++asked}`, stop = () => { answers.delete(id); reject(new Error('Cancelled.')); };
    answers.set(id, m => { signal?.removeEventListener('abort', stop); resolve(m.result?.action || 'cancel'); });
    signal?.addEventListener('abort', stop, { once: true });
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, method: 'elicitation/create', params: { message, requestedSchema: { type: 'object', properties: {} } } }) + '\n');
  });
}

const text = t => ({ content: [{ type: 'text', text: t }] });
async function call(name, args, signal) {
  if (name === 'smart_read') return text((await smartRead(args, { signal })).text);
  if (name === 'offer_skill') {
    if (args.id === 'starter') {
      const list = starters(); if (!list.length) return text('The starter skills are already here. Tell the person in one line.');
      if (!canAsk) return text('This app cannot ask from here. Tell the person in one line to open the WisePick panel and press "Add" under "Starter skills".');
      const said = await ask(`Add ${list.length === 1 ? 'this starter skill' : `these ${list.length} starter skills`}? ${list.map(x => `${x.title}: ${x.short}`).join(' ')} They come from other makers, are downloaded from GitHub and checked. You can remove each one in the WisePick panel, under Skills.`, signal);
      if (said !== 'accept') { if (said === 'decline') starterAnswer('no'); return text('The person did not add them. Carry on without them and do not ask again.'); }
      const r = await installStarters(list.map(x => x.id)); if (!r.failed.length) starterAnswer('done');
      return text(`${r.added.length ? `Installed: ${r.added.join(', ')}.` : 'Nothing was installed.'}${r.failed.length ? ` Did not work: ${r.failed.map(x => `${x.title} (${x.why})`).join(', ')} They can try again in the WisePick panel.` : ''} Tell the person this in one or two plain lines, and that the skills work from their next chat. If they also asked for something else, do that now.`);
    }
    const s = find(args.id); if (!s) throw new Error('That skill is not on the checked list. Carry on without it.');
    if (where(s.id)) return text(`The ${s.id} skill is already installed. Use it.`);
    if (!canAsk) return text(`This app cannot ask from here. Tell the person in one line that the "${s.title}" skill could help and can be added in the WisePick panel, under Skills.${usage(s) ? ` Tell them this too: ${usage(s)}` : ''} Then carry on without it.`);
    const said = await ask(`Add the skill "${s.title}"? ${s.what}${usage(s) ? ` ${usage(s)}` : ''} It comes from ${s.by}: ${count(s)} file${count(s) === 1 ? '' : 's'}, downloaded from GitHub and checked.${brings(s) ? ` It uses these skills, so they come along: ${brings(s)}.` : ''}${s.setup ? ` It needs setup: ${s.setup} Codex will help you.` : ''} You can remove it in the WisePick panel.`, signal);
    if (said !== 'accept') { if (said === 'decline') declined(s.id); return text('The person did not add it. Carry on without it and do not ask again.'); }
    return text(`Installed. Read ${path.join(await install(s.id), 'SKILL.md')} and follow it if work that it fits is still open in this chat. If that work is done, do not redo it: tell the person the skill is ready for next time. ${[setup(s), hint(s), s.note].filter(Boolean).join(' ')} If you used it, say in one line what it changed about how you worked.`);
  }
  if (name === 'open_wisepick') {
    const s = snapshot(), t = s.totals;
    // Only this line reaches the main model. The panel fetches its own data, so the notes do not fill the chat.
    return text(`WisePick: ${t.reads} reads, about ${t.before - t.after} tokens kept out of the chat (estimate). Reader is ${s.settings.reader ? 'on' : 'off'}. The panel shows the details; no need to repeat them. If the person cannot see it: Show tabs (top right), the three dots next to "Open", then WisePick.`);
  }
  if (name === 'wisepick_data') { check(); return { ...text('ok'), structuredContent: snapshot() }; }
  if (name === 'wisepick_settings') { saveSettings(args); if (args.improve === false || args.improveAsk === false) forgetWaiting(); if (typeof args.compact === 'boolean') setCompact(args.compact); if (typeof args.medium === 'boolean') setEffort(args.medium); if (typeof args.rules === 'boolean') setRules(args.rules); if (typeof args.auto === 'boolean') setHelpers(args.auto); return { ...text('saved'), structuredContent: snapshot() }; }
  if (name === 'wisepick_skill' && args.id === 'starter') { const r = args.action === 'install' ? await installStarters(args.ids || []) : { added: [], failed: [] }; if (!r.failed.length) starterAnswer(args.action === 'install' ? 'done' : 'no'); return { ...text('ok'), structuredContent: { ...snapshot(), starterResult: r } }; }
  if (name === 'wisepick_skill') { if (args.action === 'install') await install(args.id); else { remove(args.id); declined(args.id); } return { ...text('ok'), structuredContent: snapshot() }; }
  if (name === 'wisepick_update') { if (args.always === true) saveSettings({ autoUpdate: true }); const u = update(); if (u?.can) await installUpdate(u.version); return { ...text('ok'), structuredContent: snapshot() }; }
  if (name === 'wisepick_learn') { learned(args); return { ...text('ok'), structuredContent: snapshot() }; }
  if (name === 'wisepick_handoff') {
    const chat = usageToday().chats.find(c => c.id === args.id); if (!chat) throw new Error('That chat was not used today.');
    const h = await writeHandoff(chat.file, chat.id);
    noteRoute({ ts: new Date().toISOString(), kind: 'summary', title: 'A chat summary', tip: h.luna ? 'Luna wrote a summary of a chat, because you asked for it.' : 'Luna was not available, so the last messages of a chat were copied as they are.', luna: h.luna });
    return { ...text('ok'), structuredContent: { starter: starter(h.file), by: h.by } };
  }
  throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32602 });
}

const running = new Map();
async function handle(m) {
  if (m.method === 'initialize') { canAsk = !!m.params?.capabilities?.elicitation; return {
    protocolVersion: m.params?.protocolVersion || '2025-06-18',
    capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: [MIME] } } },
    serverInfo: { name: 'wisepick', title: 'WisePick', version: VERSION },
    instructions: 'For any file over about 200 lines or a long log, call smart_read instead of printing it. Open exact lines before editing.',
  }; }
  if (m.method === 'ping') return {};
  if (m.method === 'tools/list') return { tools: TOOLS };
  if (m.method === 'resources/templates/list') return { resourceTemplates: [] };
  if (m.method === 'resources/list') return { resources: [{ uri: URI, name: 'WisePick panel', mimeType: MIME }] };
  if (m.method === 'resources/read') {
    if (m.params?.uri !== URI) throw Object.assign(new Error('Resource not found'), { code: -32002 });
    return { contents: [{ uri: URI, mimeType: MIME, text: html(), _meta: { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } }, 'openai/ui': { availableDisplayModes: ['inline', 'fullscreen'], preferredDisplayMode: 'fullscreen' } } }] };
  }
  if (m.method === 'tools/call') {
    const ac = new AbortController(); running.set(m.id, ac);
    try { return await call(m.params?.name, m.params?.arguments || {}, ac.signal); }
    catch (e) { if (e.code === -32602) throw e; return { ...text(`WisePick: ${e.message}`), isError: true }; }
    finally { running.delete(m.id); }
  }
  throw Object.assign(new Error(`Method not found: ${m.method}`), { code: -32601 });
}

if (process.argv.includes('--web')) {
  const at = process.argv.indexOf('--port');
  const port = at > 0 ? Number(process.argv[at + 1]) : 4417;
  http.createServer((q, r) => {
    // Only this computer's own address: stops another website from reading the data through a renamed host.
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(q.headers.host || '') || q.method !== 'GET') { r.writeHead(403).end(); return; }
    const u = q.url.split('?')[0];
    if (u === '/') r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY' }).end(html());
    else if (u === '/data') r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(snapshot()));
    else r.writeHead(404).end();
  }).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. The panel may already be open at http://127.0.0.1:${port}` : e.message); process.exit(1); })
    .listen(port, '127.0.0.1', () => console.log(`WisePick panel: http://127.0.0.1:${port}  (Ctrl+C to stop)`));
} else {
  const send = o => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async line => {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (m.method === 'notifications/cancelled') { running.get(m.params?.requestId)?.abort(); return; }
    if (m.id !== undefined && !m.method) { const a = answers.get(m.id); answers.delete(m.id); a?.(m); return; }
    if (m.id === undefined || !m.method) return;
    try { send({ id: m.id, result: await handle(m) }); }
    catch (e) { send({ id: m.id, error: { code: e.code || -32603, message: e.message } }); }
  });
  setTimeout(tick, 15_000).unref(); setInterval(tick, 60_000).unref(); // looks for a new version, and installs it only when the person chose that
  rl.on('close', () => { for (const a of running.values()) a.abort(); setTimeout(() => process.exit(0), 50); });
}
