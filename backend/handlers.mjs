import { handle, call, USER } from './rpc.mjs';
import { db, save, now, rid } from './store.mjs';
import * as Approvals from './approvals.mjs';
import * as Memory from './memory.mjs';
import * as Tasks from './tasks.mjs';
import * as Jobs from './jobs.mjs';
import * as Asks from './asks.mjs';
import * as Forms from './forms.mjs';
import * as Drafts from './drafts.mjs';
import * as Subagents from './subagents.mjs';

const svc = 'BotService/';
const H = (name, fn) => handle(svc + name, fn);

// ---- agents -----------------------------------------------------------------
function agentOut(a) {
  return {
    id: a.id,
    agentId: a.id,
    name: a.name,
    description: a.description ?? '',
    title: a.title ?? '',
    purpose: a.purpose ?? '',
    avatarShape: a.avatarShape ?? '',
    avatarColor: a.avatarColor ?? '',
    avatarUrl: a.avatarUrl ?? '',
    avatarVersion: String(a.avatarVersion ?? 1),
    createdAtMs: BigInt(a.createdAtMs),
    updatedAtMs: BigInt(a.updatedAtMs),
    harness: 'temporal',
    role: a.role ?? '',
    visibility: 1,
    viewerIsOwner: true,
    kind: a.kind ?? 1,
    memberAgentIds: a.memberAgentIds ?? [],
    ownerDisplayName: USER.name,
    viewerCanManage: true,
    viewerAccess: 1,
    voiceId: a.voiceId ?? '',
    origin: a.origin ?? '',
  };
}
export function createAgent(fields) {
  const id = fields.agentId || rid('bot_');
  const a = {
    id,
    name: fields.name || 'Bot',
    description: fields.description,
    title: fields.title,
    purpose: fields.purpose,
    avatarShape: fields.avatarShape,
    avatarColor: fields.avatarColor,
    origin: fields.origin,
    createdAtMs: now(),
    updatedAtMs: now(),
    kind: 1,
  };
  db.agents[id] = a;
  db.transcripts[id] ??= [];
  save();
  return a;
}
function ensureMain() {
  if (db.settings.mainAgentId && db.agents[db.settings.mainAgentId]) return [db.settings.mainAgentId, false];
  const a = createAgent({ name: 'Brok', purpose: 'Your main Bot' });
  db.settings.mainAgentId = a.id;
  save();
  return [a.id, true];
}
const settingsOut = () => ({
  settings: {
    updatedAtMs: BigInt(db.settings.updatedAtMs ?? now()),
    hasSeenOnboarding: true,
    autoReviewInstructions: { ...Approvals.rules(), effectiveApprovalMode: Approvals.modeOf() },
    userTimeZoneOverride: db.settings.tzOverride ?? '',
    mainAgentId: ensureMain()[0],
    termsSeenAtMs: BigInt(db.settings.termsSeenAtMs ?? now()),
  },
});

H('ListAgents', () => {
  ensureMain();
  return { agents: Object.values(db.agents).map(agentOut) };
});
H('ListTeamAgents', () => ({}));
H('EnsureDefaultMainAgent', () => {
  const [id, created] = ensureMain();
  return { agentId: id, outcome: created ? 1 : 3 };
});
H('GetUserRuntimeSettings', settingsOut);
H('UpdateUserRuntimeSettings', req => {
  if (req.autoReviewInstructions) {
    const a = req.autoReviewInstructions;
    Object.assign(Approvals.rules(), {
      isEnabled: a.isEnabled,
      allowInstructions: [...a.allowInstructions],
      blockInstructions: [...a.blockInstructions],
      approvalMode: a.approvalMode || Approvals.rules().approvalMode,
    });
  }
  if (req.userTimeZoneOverride !== undefined) db.settings.tzOverride = req.userTimeZoneOverride;
  db.settings.updatedAtMs = now();
  save();
  return settingsOut();
});
H('ResolveAutoReviewApproval', req => {
  for (const id of [req.requestId, ...(req.groupRequestIds || [])]) Approvals.resolve(id, req.resolution);
  return { dispatched: true };
});
H('SetMainAgent', req => {
  if (db.agents[req.agentId]) db.settings.mainAgentId = req.agentId;
  save();
  return settingsOut();
});
function createAndKick(req) {
  const a = createAgent(req);
  Transcript.emitRoster(a.id, 1, agentOut(a));
  if (req.kickstartRequested && !req.introductionSuppressed) setTimeout(() => Engine.kickstart(a.id), 300);
  return a;
}
H('CreateAgent', req => ({ agent: agentOut(createAndKick(req)), harness: 2 }));
H('CreateTemporalAgent', req => ({ agent: agentOut(createAndKick(req)) }));
H('UpdateAgent', req => {
  const a = db.agents[req.id];
  if (!a) return {};
  for (const k of ['name', 'description', 'title', 'avatarShape', 'avatarColor', 'publicDescription'])
    if (req[k] || !req.partialUpdate) if (req[k] !== undefined && req[k] !== '') a[k] = req[k];
  if (req.avatarChange?.case === 'avatarDataUrl') {
    a.avatarUrl = req.avatarChange.value;
    a.avatarVersion = (a.avatarVersion ?? 1) + 1;
  }
  if (req.avatarChange?.case === 'clearAvatar') {
    a.avatarUrl = '';
    a.avatarVersion = (a.avatarVersion ?? 1) + 1;
  }
  a.updatedAtMs = now();
  save();
  return { agent: agentOut(a) };
});
H('DeleteAgent', req => {
  if (db.agents[req.id]?.kind !== 2)
    import('./box.mjs').then(BotComputer => BotComputer.forgetBot(req.id)).catch(() => {});
  import('./signins.mjs').then(Signins => Signins.forgetBot(req.id));
  delete db.agents[req.id];
  if (db.settings.mainAgentId === req.id) delete db.settings.mainAgentId;
  save();
  return {};
});
H('ListDeletedAgentIds', () => ({}));
H('CreateRoom', req => {
  const r = Rooms.create(req, createAgent);
  Transcript.emitRoster(r.id, 1, agentOut(r));
  return { agent: agentOut(r) };
});
H('SetRoomMembers', req => {
  const r = Rooms.setMembers(req.agentId, req.memberAgentIds);
  if (r) Transcript.emitRoster(r.id, 5, agentOut(r));
  return r ? { agent: agentOut(r) } : {};
});
H('AddRoomPeople', req => ({ agent: db.agents[req.agentId] ? agentOut(db.agents[req.agentId]) : undefined }));
H('RemoveRoomPeople', req => ({
  agent: db.agents[req.agentId] ? agentOut(db.agents[req.agentId]) : undefined,
}));

// ---- transcripts / chat -----------------------------------------------------
import * as Transcript from './transcript.mjs';
import * as Engine from './engine.mjs';

const liveState = id => {
  const ho = Handoff.current(id);
  return {
    agentId: id,
    isRunning: Transcript.isLive(id),
    updatedAtMs: BigInt(now()),
    staleAfterMs: 120000n,
    ...(ho ? { boxHandoffRequestId: ho.requestId, boxHandoffInstruction: ho.instruction } : {}),
  };
};
H('ListTranscriptEntries', req => ({
  entries: Transcript.list(req.agentId, Number(req.beforeSeq || 0), req.limit)
    .reverse()
    .map(Transcript.toWire),
  generation: Transcript.GENERATION,
  updatedSeqLocked: true,
}));

H('WatchTranscripts', async function* (req, ctx) {
  const q = [];
  let wake = null;
  const push = f => {
    q.push(f);
    wake?.();
  };
  const cursors = new Map(req.cursors.map(c => [c.agentId, c]));
  const watching = id => cursors.size === 0 || cursors.has(id) || req.includeUnlistedAgents;
  push({
    frame: {
      case: 'connected',
      value: { streamId: rid('w_'), serverTimeMs: BigInt(now()), absoluteLifetimeMs: 3600000n },
    },
  });
  for (const c of req.cursors) {
    const fresh = c.generation !== Transcript.GENERATION;
    const rows = fresh
      ? Transcript.list(c.agentId, 0, 200)
      : Transcript.since(c.agentId, Number(c.afterUpdatedSeq));
    if (fresh && c.generation)
      push({
        frame: {
          case: 'cleared',
          value: { agentId: c.agentId, newGeneration: Transcript.GENERATION, sessionId: c.sessionId },
        },
      });
    if (rows.length || fresh)
      push({
        frame: {
          case: 'rows',
          value: {
            agentId: c.agentId,
            generation: Transcript.GENERATION,
            entries: rows.map(Transcript.toWire),
            replay: true,
            sessionId: c.sessionId,
          },
        },
      });
  }
  push({
    frame: { case: 'agentState', value: { live: Object.keys(db.agents).map(liveState), snapshot: true } },
  });
  const offRows = Transcript.onRows((agentId, rows) => {
    if (watching(agentId))
      push({
        frame: {
          case: 'rows',
          value: { agentId, generation: Transcript.GENERATION, entries: rows.map(Transcript.toWire) },
        },
      });
  });
  const offLive = Transcript.onLive(agentId =>
    push({ frame: { case: 'agentState', value: { live: [liveState(agentId)] } } }),
  );
  const offRoster = Transcript.onRoster((agentId, kind, agent) =>
    push({
      frame: {
        case: 'rosterChanged',
        value: { kind, agentId, changedAtMs: BigInt(now()), ...(agent ? { agent } : {}) },
      },
    }),
  );
  const offState = Transcript.onStateChanged((agentId, families) =>
    push({ frame: { case: 'agentStateChanged', value: { agentId, families, changedAtMs: BigInt(now()) } } }),
  );
  const hb = setInterval(
    () => push({ frame: { case: 'heartbeat', value: { serverTimeMs: BigInt(now()) } } }),
    15000,
  );
  try {
    while (!ctx.signal.aborted) {
      while (q.length) yield q.shift();
      await new Promise(r => {
        wake = r;
        ctx.signal.addEventListener('abort', r, { once: true });
      });
      wake = null;
    }
  } finally {
    offRows();
    offLive();
    offRoster();
    offState();
    clearInterval(hb);
  }
});

H('SendUserMessage', req => {
  req.attachmentPaths ??= [];
  req.attachmentNames ??= [];
  if (!db.agents[req.agentId])
    return { dispatched: false, delivery: 4, refusal: { failureCode: 'not_found', message: 'No such Bot' } };
  const dup = (db.transcripts[req.agentId] ?? []).some(r => r.entryId === req.messageId);
  if (dup) return { dispatched: true, delivery: 3, mode: 3 };
  req.attachmentPaths.forEach((p, i) =>
    Transcript.append(req.agentId, {
      kind: 'user-attachment',
      file_path: p,
      name: req.attachmentNames[i] || p.split('/').pop(),
      ...Files.describe(p),
      clientNonce: req.messageId || undefined,
    }),
  );
  const urow = Transcript.append(req.agentId, {
    id: req.messageId || rid('m_'),
    clientNonce: req.messageId || undefined,
    kind: 'message',
    role: 'user',
    content: req.text,
    timestampMs: Number(req.sentAtMs) || now(),
    ...(req.attachmentPaths?.length
      ? { attachments: req.attachmentPaths.map((p, i) => ({ path: p, name: req.attachmentNames[i] })) }
      : {}),
    ...(req.sent ? { sent: req.sent } : {}),
  });
  const text = req.text + Files.attachedNote(req.attachmentPaths) + (req.sentNote || '');
  AskAgain.heard(req.agentId);
  const onTasksPage = req.sendPage === 1 || !!req.taskId;
  if (onTasksPage) Engine.sendUserMessage(req.agentId, Tasks.fromMessage(req.agentId, text, req.taskId));
  else if (Rooms.isRoom(req.agentId)) Rooms.onUserMessage(req.agentId, text);
  else if (req.sent || (!Asks.answer(req.agentId, text) && !MacControl.steer(req.agentId, text)))
    Engine.sendUserMessage(req.agentId, text, req.onDone, { fromUser: true, rowId: urow.entryId });
  return { dispatched: true, delivery: 2, mode: 3, workflowId: rid('wf_') };
});
Jobs.wire({
  busy: id => Engine.runningIds().includes(id) || Transcript.isLive(id),
  stop: id => Engine.interrupt(id),
  start: (id, text, prompt) => {
    Transcript.append(id, {
      id: rid('m_'),
      kind: 'message',
      role: 'user',
      content: text,
      timestampMs: now(),
    });
    Engine.sendUserMessage(id, prompt);
  },
  say: (id, text) => call(svc + 'SendUserMessage', { agentId: id, text, messageId: rid('m_') }),
  answer: (id, entryId, value) => call(svc + 'RespondWidget', { agentId: id, entryId, value }),
});
H('GetSendStatus', () => ({}));
H('InterruptAgentRun', req => {
  Engine.interrupt(req.agentId);
  return {};
});
H('StartFreshConversation', req => {
  const a = db.agents[req.agentId];
  if (!a) return {};
  db.transcripts[req.agentId] = [];
  delete a.localSession;
  delete a.laneSeen;
  if (db.apiHistory) for (const k of [a.id, a.id + ':open']) delete db.apiHistory[k];
  if (Engine.canHandOver(a.id)) {
    a.wantsFresh = true;
    Engine.startHandover(a.id);
  } else delete a.sessionId;
  save();
  return {};
});

// ---- routines (automations) ------------------------------------------------------------------------
import * as Watch from './watch.mjs';
import * as MailCards from './mailcards.mjs';
import * as AskAgain from './askagain.mjs';
import * as Routines from './routines.mjs';
import * as Mcp from './mcp.mjs';
import * as MacControl from './mac.mjs';
MacControl.onUnheard(text => Engine.sendUserMessage(db.settings.mainAgentId, text));
const autos = agentId => Routines.forAgent(agentId).map(Routines.wire);
H('ListAgentAutomations', req => ({ automations: autos(req.agentId) }));
H('ListAccountAutomations', req => ({
  agents: (req.agentIds.length ? req.agentIds : Object.keys(db.agents)).map(id => ({
    agentId: id,
    automations: autos(id),
  })),
}));
H('ListAgentRoutines', req => ({
  routines: Routines.forAgent(req.agentId).map(Routines.routineWire),
  routinePolicy: { allowCollaboratorCreation: true, viewerAllowedActions: [1, 2] },
}));
H('SetAgentAutomationEnabled', req => {
  Routines.update(req.automationId, { isEnabled: req.isEnabled });
  return { automations: autos(req.agentId) };
});
H('SetAgentRoutineEnabled', req => ({
  routine: Routines.routineWire(Routines.update(req.automationId, { isEnabled: req.isEnabled })),
}));
H('DeleteAgentAutomation', req => {
  Routines.remove(req.automationId);
  return { automations: autos(req.agentId) };
});
H('RunAgentAutomationNow', req => {
  Routines.runNow(req.automationId);
  return {};
});
H('RerunAgentAutomationFromCard', req => {
  Routines.runNow(req.automationId);
  return {};
});

Routines.startScheduler(Engine.runFresh, Engine.noteRoutine);
Watch.begin(Engine.runFresh, Engine.noteRoutine);
MailCards.setTell(Engine.tellQuietly);
import('./x/index.mjs').then(XPosts => XPosts.setTell(Engine.tellQuietly));
import('./gfiles.mjs').then(GoogleFiles => GoogleFiles.setTell(Engine.tellQuietly));
AskAgain.use(Engine);
Attention.onNeed(id => {
  const a = db.agents[id];
  if (a?.hidden) {
    a.hidden = false;
    save();
    Transcript.emitRoster(id, 2);
  }
});
Gateway.start(Engine, Rooms);
Teams.wire(
  f => {
    const a = createAgent(f);
    Transcript.emitRoster(a.id, 1, agentOut(a));
    return a;
  },
  f => {
    const r = Rooms.create(f, createAgent);
    Transcript.emitRoster(r.id, 1, agentOut(r));
    return r;
  },
);
Rooms.wire(Engine.runFresh);
Backup.startAuto();
const SHAPES = ['pebble', 'cloud', 'teardrop'];
const COLORS = ['blue', 'green', 'orange', 'red', 'purple', 'pink'];
Mcp.setHooks({
  createBot: ({ name, purpose, instructions, color, shape }) => {
    const pick = (list, v) => (list.includes(v) ? v : list[Math.floor(Math.random() * list.length)]);
    return createAndKick({
      name,
      purpose,
      title: purpose,
      description: instructions,
      avatarShape: pick(SHAPES, shape),
      avatarColor: pick(COLORS, color),
      kickstartRequested: true,
    });
  },
  updateBot: (id, { name, purpose, instructions }) => {
    const a = db.agents[id];
    if (!a) return;
    if (name) a.name = String(name).slice(0, 40);
    if (purpose) {
      a.purpose = a.title = String(purpose).slice(0, 120);
    }
    if (instructions) a.description = String(instructions).slice(0, 4000);
    a.updatedAtMs = now();
    save();
    Transcript.emitRoster(id, 2, agentOut(a));
  },
  sendToBot: (to, text, from) => {
    const fromBot = db.agents[from];
    if (db.agents[from] && db.agents[to]) Subagents.track(from, to, text);
    Transcript.append(to, {
      kind: 'message',
      role: 'user',
      content: text,
      fromAgent: { id: from, name: fromBot?.name ?? 'Bot' },
      toAgent: { id: to },
    });
    Engine.sendUserMessage(
      to,
      `[Task from your fellow Bot “${fromBot?.name}” (id ${from}). Do it, and when you have the result or finish, report back to “${fromBot?.name}” with mcp__brok__message_bot so they can tell the user. Always report back on completion, even a one-line "done".]\n\n${text}`,
    );
  },
});
Transcript.onLive((agentId, isRunning) => {
  if (!isRunning) Subagents.clearChild(agentId);
});
H('ListSubagents', req => ({
  subagents: Subagents.forParent(req.agentId).map(s => ({
    subagentId: s.childId,
    subagentType: db.agents[s.childId]?.name ?? 'Bot',
    title: s.title,
    startedAtMs: BigInt(s.startedAt),
    freshUntilMs: BigInt(Date.now() + 120000),
  })),
}));

H('EndBoxHandoff', req => ({ dispatched: Handoff.end(req.agentId, req.requestId, req.trigger) }));

H('RespondWidget', req => {
  Transcript.append(req.agentId, { kind: 'message', role: 'user', content: req.value, replyTo: req.entryId });
  const ok = Asks.answer(req.agentId, req.value, req.entryId);
  if (!ok) Engine.sendUserMessage(req.agentId, req.value);
  return { accepted: true };
});
H('DismissWidget', req => {
  Asks.answer(req.agentId, '(the user dismissed the question)', req.entryId);
  return {};
});

H('SubmitUserForm', req => {
  const values = Object.fromEntries(Object.entries(req.values || {}).map(([k, v]) => [k, String(v)]));
  const ok = Forms.submit(req.agentId, req.entryId, values);
  return { accepted: ok };
});
H('DismissUserForm', req => {
  Forms.dismiss(
    req.agentId,
    req.entryId,
    req.mode === 2 || req.mode === 'ESCALATED' ? 'escalated' : 'dismissed',
  );
  return { accepted: true };
});

H('GetIMessageDraftSender', () => Drafts.senderReady());
H('SendDraft', async req => {
  if (req.imessage) return Drafts.send(req.agentId, req.entryId, req.imessage);
  return {
    accepted: false,
    refusal: {
      message:
        'This kind of message can only be sent through a connected account, which Brok does not have yet.',
    },
  };
});
H('DiscardDraft', req => Drafts.discard(req.agentId, req.entryId));

// ---- skills & memories -----------------------------------------------------------------------------
import * as Skills from './skills.mjs';

H('ListAgentSkills', req => ({
  skills: Skills.list(req.agentId).map(s => ({
    id: s.id,
    name: s.name,
    description: s.description,
    body: s.body,
    source: 'bot',
  })),
}));
H('AddAgentSkill', req => ({ skill: Skills.save(req.agentId, req) }));
H('UpdateAgentSkill', req => ({ skill: Skills.save(req.agentId, req) }));
H('RemoveAgentSkill', req => {
  Skills.remove(req.agentId, req.name);
  return {};
});
H('ListAgentTasks', req => Tasks.wireList(req.agentId, req.includeRecentlyDone !== false));
H('MarkAgentTaskDone', req => ({ tasks: Tasks.markDone(req.agentId, req.taskId) }));
H('MarkAgentTaskRead', req => ({ tasks: Tasks.markRead(req.agentId, req.taskId) }));
H('SetAgentTaskPinned', req => ({ tasks: Tasks.setPinned(req.agentId, req.taskId, !!req.pinned) }));
H('ListUserBotMemories', () => ({
  memories: Memory.confirmed().map(m => ({ factId: m.id, text: m.text, learnedAtMs: BigInt(m.createdAt) })),
}));

// ---- search ------------------------------------------------------------------------------------------
H('SearchTranscripts', req => {
  const q = req.query.trim().toLowerCase();
  if (!q || req.target === 2) return { complete: true };
  const out = [];
  for (const [agentId, rows] of Object.entries(db.transcripts)) {
    if (req.agentId && req.agentId !== agentId) continue;
    for (const r of rows) {
      const b = r.body;
      const text =
        b.kind === 'message'
          ? b.content
          : b.kind === 'send-message' && b.message?.type === 'text'
            ? b.message.content
            : '';
      if (!text) continue;
      const i = text.toLowerCase().indexOf(q);
      if (i < 0) continue;
      out.push({
        agentId,
        entryId: r.entryId,
        seq: BigInt(r.seq),
        role: b.role === 'user' ? 'user' : 'assistant',
        timestampMs: BigInt(b.timestampMs ?? 0),
        snippet: (i > 40 ? '…' : '') + text.slice(Math.max(0, i - 40), i + q.length + 80),
      });
    }
  }
  out.sort((a, b) => Number(b.timestampMs - a.timestampMs));
  return { messageMatches: out.slice(0, req.limit || 50), complete: true };
});

// ---- attachments ---------------------------------------------------------------------------------------
import * as Files from './files.mjs';
import { PORT } from './rpc.mjs';
const BASE = `http://127.0.0.1:${PORT}`;
H('BeginAttachmentUpload', req => Files.begin(req, BASE));
H('CompleteAttachmentUpload', req => Files.complete(req.uploadToken));
H('AbortAttachmentUpload', () => ({}));
H('UploadAgentAttachmentChunk', req => Files.chunk(req));
H('ResolveAttachmentReads', req => ({ reads: req.paths.map(p => Files.readUrl(p, BASE)) }));
H('ReadAgentAttachmentChunk', req => Files.readChunk(req.path, req.offset, req.length));

// ---- voice: one-shot transcription (voice memos etc.) ---------------------------------------------
import * as SpeechToText from './stt.mjs';
handle('AiService/TranscribeAudio', async req => {
  const t0 = now();
  const text = await SpeechToText.transcribeFile(
    typeof req.audio === 'string' ? Buffer.from(req.audio, 'base64') : Buffer.from(req.audio || []),
    req.mimeType,
    req.language,
  );
  return { text, transcriptionTimeMs: BigInt(now() - t0) };
});
import * as TextToSpeech from './tts.mjs';
handle('AiService/TextToSpeech', async req => {
  const t0 = now();
  const r = await TextToSpeech.read(req.text.trim(), req.voiceId);
  return { ...r, synthesisTimeMs: BigInt(now() - t0) };
});

// ---- secrets -------------------------------------------------------------------------------------------
import * as Secrets from './secrets.mjs';
import './usage.mjs';
import './accounts.mjs';
import * as Handoff from './handoff.mjs';
import * as Attention from './attention.mjs';
import * as Backup from './backup.mjs';
import * as Rooms from './rooms.mjs';
import * as Gateway from './gateway.mjs';
import * as Teams from './teams.mjs';
H('SubmitSecret', req => ({ accepted: Secrets.submit(req.entryId, req.value) }));
