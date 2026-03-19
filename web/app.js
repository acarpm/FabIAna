/*
╔══════════════════════════════════════════════════════════════╗
║  app.js  ·  FluxChat                                        ║
║  ─────────────────────────────────────────────────────────  ║
║  Plain JavaScript. No frameworks. No build step.           ║
║                                                             ║
║  HOW TO READ THIS FILE                                      ║
║  ──────────────────────────────────────────────────────     ║
║  Each section is labeled with a number + title.            ║
║  They are loosely ordered from "most-likely-to-change"     ║
║  (Config, Mock data) to "rarely touch" (Utilities).        ║
║                                                             ║
║  SECTIONS                                                   ║
║  ──────────────────────────────────────────────────────     ║
║  1  Config        — defaults & mock data                   ║
║  2  State         — runtime variables                      ║
║  3  Start         — entry point                            ║
║  4  Storage       — localStorage helpers                   ║
║  5  Events        — every listener in one place            ║
║  6  Pages         — navigation between Chat/DB/History…    ║
║  7  Sidebar       — collapse + recent-chats list           ║
║  8  Chat          — send, render, clear, export            ║
║  9  API           — callAPI() — swap mock for real fetch   ║
║  10 Settings      — read form → save → display             ║
║  11 Database      — table, search, paginate, CRUD          ║
║  12 History       — render cards + filter tabs             ║
║  13 Modal         — generic dialog                         ║
║  14 Toast         — notification helper                    ║
║  15 Utilities     — tiny helpers used everywhere           ║
╚══════════════════════════════════════════════════════════════╝
*/

'use strict';


/* ══════════════════════════════════════════════════════════════
   1. CONFIG
   Change these defaults for your project.
   They are the factory-reset values for state.settings.
══════════════════════════════════════════════════════════════ */

const CONFIG = {
  apiEndpoint:  'http://localhost:8000/v1',
  apiKey:       '',
  model:        'llama3:8b',
  temperature:  0.7,
  maxTokens:    2048,
  systemPrompt: 'You are a helpful AI assistant with access to a database. ' +
                'Answer accurately and use database context when relevant.',
  dbUrl:        'postgresql://localhost:5432/mydb',
  dbInject:     true,    // prepend DB schema summary to every system prompt
  queryLimit:   100,     // max rows the DB tool returns
  stream:       true,    // reserved for streaming implementation
  saveHistory:  true,    // persist conversations to localStorage
  showTokens:   false,   // show token count under each message
};

// Sample database tables (replace with real API calls)
const MOCK_DB = {
  conversations: {
    cols: ['ID','Title','Model','Messages','Status','Created','Actions'],
    rows: [
      ['c_001','SQL Optimization',  'gpt-4o',         '12','active',  'Mar 12'],
      ['c_002','Data Analysis',     'gpt-4-turbo',    '8', 'active',  'Mar 12'],
      ['c_003','Schema Review',     'gpt-4o',         '5', 'inactive','Mar 11'],
      ['c_004','Model Benchmarks',  'claude-3-opus',  '20','active',  'Mar 10'],
      ['c_005','Segmentation Query','mistral-large',  '15','inactive','Mar 09'],
      ['c_006','API Integration',   'claude-3-sonnet','9', 'error',   'Mar 07'],
      ['c_007','Report Generation', 'gpt-4o',         '3', 'active',  'Mar 06'],
      ['c_008','DB Query Help',     'llama-3-70b',    '7', 'inactive','Mar 05'],
      ['c_009','Code Review',       'gpt-4o',         '11','active',  'Mar 04'],
      ['c_010','Dashboard Design',  'gpt-4-turbo',    '6', 'inactive','Mar 03'],
    ],
  },
  messages: {
    cols: ['ID','Conv ID','Role','Preview','Tokens','Status','Created','Actions'],
    rows: [
      ['m_001','c_001','user',     'How to optimize JOIN…', '42', 'active',  'Mar 12'],
      ['m_002','c_001','assistant','To optimize a JOIN…',   '310','active',  'Mar 12'],
      ['m_003','c_002','user',     'Summarize Q1 sales…',   '28', 'active',  'Mar 12'],
      ['m_004','c_003','user',     'Review this schema…',   '55', 'inactive','Mar 11'],
      ['m_005','c_004','assistant','GPT-4o scored higher…', '220','active',  'Mar 10'],
      ['m_006','c_004','user',     'Compare models on…',    '33', 'active',  'Mar 10'],
      ['m_007','c_005','user',     'Which users churned…',  '48', 'inactive','Mar 09'],
      ['m_008','c_006','assistant','Here is the fn…',       '400','error',   'Mar 07'],
    ],
  },
  documents: {
    cols: ['ID','Name','Type','Size','Status','Uploaded','Actions'],
    rows: [
      ['d_001','schema_v3.sql',     'SQL', '12 KB', 'active',  'Mar 10'],
      ['d_002','sales_data_q1.csv', 'CSV', '2.4 MB','active',  'Mar 08'],
      ['d_003','system_prompt.txt', 'TXT', '1.2 KB','active',  'Mar 05'],
      ['d_004','user_segments.json','JSON','340 KB','inactive','Mar 02'],
      ['d_005','db_backup_mar.sql', 'SQL', '8.1 MB','inactive','Feb 28'],
    ],
  },
  users: {
    cols: ['ID','Username','Email','Role','Status','Last Active','Actions'],
    rows: [
      ['u_001','alice','alice@example.com','admin','active',  'Mar 12'],
      ['u_002','bob',  'bob@example.com',  'user', 'active',  'Mar 11'],
      ['u_003','carol','carol@example.com','user', 'inactive','Mar 01'],
      ['u_004','dave', 'dave@example.com', 'admin','active',  'Mar 12'],
    ],
  },
};

// Sample history cards (replace with API call)
const MOCK_HISTORY = [
  {id:1, title:'SQL Query Optimization', preview:'How can I optimize this JOIN across 3 million rows?',         date:'Mar 12 · 14:32', model:'gpt-4o',         type:'chat'},
  {id:2, title:'Data Analysis Report',   preview:'Summarize the weekly sales trends from the database.',        date:'Mar 12 · 11:08', model:'gpt-4-turbo',    type:'chat'},
  {id:3, title:'Schema Review Session',  preview:'Added 4 columns · Modified 2 tables',                         date:'Mar 11 · 16:55', model:'—',               type:'db'  },
  {id:4, title:'Model Benchmarks',       preview:'Compare response quality between gpt-4o and claude-3-opus.',  date:'Mar 10 · 09:14', model:'gpt-4o',         type:'chat'},
  {id:5, title:'User Segmentation',      preview:'Which users churned in Q1 based on the activity table?',      date:'Mar 09 · 20:41', model:'mistral-large',  type:'chat'},
  {id:6, title:'Record Import Session',  preview:'Imported 248 records from CSV · 0 errors',                    date:'Mar 08 · 15:22', model:'—',               type:'db'  },
  {id:7, title:'API Integration Help',   preview:'Write a Python function to call my /v1/chat endpoint.',       date:'Mar 07 · 10:03', model:'claude-3-sonnet', type:'chat'},
];


/* ══════════════════════════════════════════════════════════════
   2. STATE
   One object holds all runtime data.
   Rule: always read from state, never from the DOM.
   Rule: always update state first, then re-render.
══════════════════════════════════════════════════════════════ */

const state = {
  // User preferences — loaded from localStorage, falls back to CONFIG
  settings: { ...CONFIG },

  // All conversations: [{ id, title, messages:[], createdAt }]
  // A message is: { role: 'user'|'assistant', content: string, time: string }
  conversations: [],
  activeConvId:  null,   // ID of the conversation currently shown

  // UI flags
  sidebarCollapsed: false,
  currentPage:      'chat',
  isWaiting:        false,  // true while awaiting API → prevents double-send

  // Database page
  dbTable:      'conversations',
  dbAllRows:    [],   // full copy of loaded rows
  dbFiltered:   [],   // rows after search
  dbPage:       0,    // current page (0-indexed)
  dbPageSize:   8,

  // Modal
  modalOnSave: null,  // callback set when openModal() is called
};


/* ══════════════════════════════════════════════════════════════
   3. START
   DOMContentLoaded fires once the HTML is parsed.
   Run setup steps in this order — changing the order breaks things.
══════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  loadStorage();                   // restore saved settings + conversations
  syncFormToState();               // push state.settings → form fields
  bindEvents();                    // attach all listeners
  renderConvList();                // fill sidebar "Recent" list
  renderHistoryGrid(MOCK_HISTORY); // fill History page
  loadTable('conversations');      // show default DB table
  newConversation(false);          // open a blank chat (no toast on first load)
});


/* ══════════════════════════════════════════════════════════════
   4. STORAGE
   Two localStorage keys:
     fluxchat_settings  → JSON of state.settings
     fluxchat_convs     → JSON array of conversations
══════════════════════════════════════════════════════════════ */

function loadStorage() {
  try {
    // Object.assign means new CONFIG keys always get their default value
    // even for users who already have an older saved settings object
    const saved = JSON.parse(localStorage.getItem('fluxchat_settings') || '{}');
    Object.assign(state.settings, saved);
  } catch (_) {/* bad JSON — just use CONFIG defaults */}

  try {
    state.conversations = JSON.parse(localStorage.getItem('fluxchat_convs') || '[]');
  } catch (_) { state.conversations = []; }
}

function persistSettings() {
  localStorage.setItem('fluxchat_settings', JSON.stringify(state.settings));
}

function persistConversations() {
  if (state.settings.saveHistory) {
    localStorage.setItem('fluxchat_convs', JSON.stringify(state.conversations));
  }
}


/* ══════════════════════════════════════════════════════════════
   5. EVENTS
   All addEventListener calls live here — one place to audit
   every user interaction in the entire app.
══════════════════════════════════════════════════════════════ */

function bindEvents() {

  // Sidebar
  id('sidebar-toggle').addEventListener('click', toggleSidebar);
  id('new-chat-btn').addEventListener('click', () => newConversation(true));

  // Page navigation — all four nav items share the class .nav-item[data-page]
  document.querySelectorAll('.nav-item[data-page]').forEach(el => {
    el.addEventListener('click', () => showPage(el.dataset.page));
  });

  // ── Chat ──
  id('send-btn').addEventListener('click', sendMessage);

  id('chat-input').addEventListener('keydown', e => {
    // Enter = send.  Shift+Enter = newline (native textarea behavior).
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  id('chat-input').addEventListener('input', () => autoGrow(id('chat-input')));

  // Clicking the model pill opens Settings
  id('model-pill').addEventListener('click', () => showPage('settings'));

  id('btn-export').addEventListener('click', exportChat);
  id('btn-clear').addEventListener('click',  clearChat);

  // ── Settings ──
  id('s-temp').addEventListener('input', function () {
    id('s-temp-val').textContent = parseFloat(this.value).toFixed(2);
  });
  id('s-model').addEventListener('change', function () {
    updateModelLabel(this.value); // live-update badge + pill on select change
  });
  id('save-btn').addEventListener('click',       saveSettings);
  id('test-btn').addEventListener('click',       testConnection);
  id('edit-prompt-btn').addEventListener('click',openPromptModal);

  // ── Database ──
  id('db-search').addEventListener('input',   e  => searchTable(e.target.value));
  id('table-select').addEventListener('change', e  => loadTable(e.target.value));
  id('db-add-btn').addEventListener('click',       openAddModal);
  id('db-refresh-btn').addEventListener('click',   refreshTable);
  id('db-export-btn').addEventListener('click',    exportCSV);

  // ── History filter tabs — event delegation on the parent ──
  id('history-filters').addEventListener('click', e => {
    const tab = e.target.closest('.tab[data-filter]');
    if (!tab) return;
    document.querySelectorAll('#history-filters .tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    filterHistory(tab.dataset.filter);
  });

  // ── Modal ──
  id('modal-backdrop').addEventListener('click', e => {
    if (e.target === id('modal-backdrop')) closeModal(); // click outside = close
  });
  id('modal-cancel').addEventListener('click', closeModal);
  id('modal-save').addEventListener('click',   confirmModal);
}


/* ══════════════════════════════════════════════════════════════
   6. PAGES
   showPage() is the only function that changes which page is visible.
══════════════════════════════════════════════════════════════ */

function showPage(name) {
  // Hide every page, show only the target
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  id('page-' + name).classList.add('active');
  state.currentPage = name;

  // Update topbar title
  const titles = { chat:'Chat', settings:'Paramètre', database:'Base de données', history:'Historique' };
  id('topbar-title').textContent = titles[name] || name;

  // Model badge is only shown on the chat page
  id('topbar-model').style.display = (name === 'chat') ? '' : 'none';

  // Sync nav highlight
  document.querySelectorAll('.nav-item[data-page]').forEach(el => {
    el.classList.toggle('active', el.dataset.page === name);
  });
}


/* ══════════════════════════════════════════════════════════════
   7. SIDEBAR
══════════════════════════════════════════════════════════════ */

function toggleSidebar() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  id('sidebar').classList.toggle('collapsed', state.sidebarCollapsed);
}

// Build the recent-conversations list in the sidebar
function renderConvList() {
  const container = id('conv-list');

  // Newest first, capped at 12
  const recent = [...state.conversations].reverse().slice(0, 12);

  if (recent.length === 0) {
    container.innerHTML = `<div style="padding:8px 16px;font-size:11px;color:var(--text-3)">No chats yet</div>`;
    return;
  }

  container.innerHTML = recent.map(conv => `
    <div class="conv-item ${conv.id === state.activeConvId ? 'active' : ''}"
         data-id="${conv.id}">
      <div class="conv-title">${safe(conv.title)}</div>
      <div class="conv-meta">${conv.messages.length} message${conv.messages.length !== 1 ? 's' : ''}</div>
    </div>
  `).join('');

  // Listeners must be attached after innerHTML is set
  container.querySelectorAll('.conv-item').forEach(el => {
    el.addEventListener('click', () => loadConversation(el.dataset.id));
  });
}


/* ══════════════════════════════════════════════════════════════
   8. CHAT
══════════════════════════════════════════════════════════════ */

// Create a blank conversation and open the chat page
function newConversation(showToast = true) {
  const conv = {
    id:        'conv_' + Date.now(),  // unique timestamp ID
    title:     'Nouveau chat',
    messages:  [],
    createdAt: new Date().toISOString(),
  };
  state.conversations.push(conv);
  state.activeConvId = conv.id;

  renderMessages([]);         // show the welcome / empty state
  persistConversations();
  renderConvList();
  showPage('chat');

  if (showToast) toast('New conversation started', 'info', '◈');
  id('chat-input').focus();
}

// Load a saved conversation into the chat pane
function loadConversation(convId) {
  const conv = state.conversations.find(c => c.id === convId);
  if (!conv) return;

  state.activeConvId = convId;
  renderMessages(conv.messages);  // replay saved messages into the DOM
  showPage('chat');
  renderConvList();               // refresh sidebar active highlight
}

// Returns the currently active conversation object
function activeConv() {
  return state.conversations.find(c => c.id === state.activeConvId);
}

// Rebuild the entire #messages div from an array of message objects
function renderMessages(messages) {
  const container = id('messages');
  container.innerHTML = '';

  if (messages.length === 0) {
    // Inject welcome state and re-bind chip buttons
    container.innerHTML = `
      <div class="empty-state" id="empty-state">
            <div class="empty-icon">✦</div>
            <h3>A quoi tu penses ?</h3>
            <p>Ton LLM est en ligne et ta base de données est connectée.</p>
            <div class="chips" style="margin-top:var(--sp-2)">
              <button class="chip" data-suggestion="Summarize the latest database entries">Resume la DB</button>
              <button class="chip" data-suggestion="What models are available?">Modèles disponible</button>
              <button class="chip" data-suggestion="Help me write a SQL query">Ecrire du SQL</button>
              <button class="chip" data-suggestion="Analyze recent conversation trends">Trends</button>
            </div>
          </div>
        </div>r`;

    // Chips are new DOM nodes — must bind AFTER innerHTML is set
    container.querySelectorAll('.chip[data-suggestion]').forEach(chip => {
      chip.addEventListener('click', () => {
        id('chat-input').value = chip.dataset.suggestion;
        autoGrow(id('chat-input'));
        sendMessage();
      });
    });
    return;
  }

  messages.forEach(m => addBubble(m.role, m.content, m.time, false));
  container.scrollTop = container.scrollHeight;
}

// Send the message in the textarea
async function sendMessage() {
  if (state.isWaiting) return;  // block while API is responding

  const textarea = id('chat-input');
  const text     = textarea.value.trim();
  if (!text) return;

  // Remove the welcome state if visible
  id('empty-state')?.remove();

  // Reset the textarea
  textarea.value = '';
  textarea.style.height = 'auto';

  // Lock UI
  state.isWaiting = true;
  id('send-btn').disabled = true;

  const time = nowTime();
  const conv = activeConv();

  // 1. Save user message to state
  conv.messages.push({ role:'user', content:text, time });

  // 2. Auto-title the conversation from its first message
  if (conv.messages.length === 1) {
    conv.title = text.length > 44 ? text.slice(0, 42) + '…' : text;
    renderConvList();
  }

  // 3. Render user bubble
  addBubble('user', text, time, true);

  // 4. Show typing dots
  const typingId = showTypingDots();

  try {
    // 5. Call the API
    const reply     = await callAPI(conv.messages);
    const replyTime = nowTime();

    removeTypingDots(typingId);

    // 6. Save + render assistant reply
    conv.messages.push({ role:'assistant', content:reply, time:replyTime });
    addBubble('assistant', reply, replyTime, true);
    persistConversations();

  } catch (err) {
    removeTypingDots(typingId);
    // Show errors inline so the user always sees what went wrong
    addBubble('assistant', '⚠ ' + (err.message || 'Request failed — check Settings.'), nowTime(), true);
    toast(err.message || 'API error', 'error', '✕');
  }

  // Unlock
  state.isWaiting = false;
  id('send-btn').disabled = false;
  id('chat-input').focus();
}

// Create a message bubble div and append it to #messages
function addBubble(role, content, time, scroll) {
  const container = id('messages');
  const isUser    = role === 'user';

  const wrap  = document.createElement('div');
  wrap.className = `bubble-wrap ${role}`;
  wrap.innerHTML = `
    <div class="bubble-meta">
      <div class="bubble-avatar ${role}">${isUser ? 'U' : 'AI'}</div>
      <span class="bubble-role">${isUser ? 'You' : 'Assistant'}</span>
      <span class="bubble-time">${time}</span>
    </div>
    <div class="bubble-body">${renderMarkdown(content)}</div>
    <div class="bubble-actions">
      <button class="bubble-btn copy-btn">copy</button>
      ${!isUser ? '<button class="bubble-btn regen-btn">↻ regen</button>' : ''}
    </div>`;

  // Copy button uses the Clipboard API
  wrap.querySelector('.copy-btn').addEventListener('click', () => {
    navigator.clipboard.writeText(content)
      .then(() => toast('Copied', 'success', '◈'))
      .catch(() => toast('Copy failed', 'error', '✕'));
  });

  // Regen button re-runs the last assistant reply
  wrap.querySelector('.regen-btn')?.addEventListener('click', regenReply);

  container.appendChild(wrap);
  if (scroll) container.scrollTop = container.scrollHeight;
}

// Show three animated dots while waiting for API
function showTypingDots() {
  const id_   = 'typing_' + Date.now();
  const wrap  = document.createElement('div');
  wrap.id        = id_;
  wrap.className = 'bubble-wrap assistant';
  wrap.innerHTML = `
    <div class="bubble-meta">
      <div class="bubble-avatar assistant">AI</div>
      <span class="bubble-role">Assistant</span>
    </div>
    <div class="bubble-body">
      <div class="typing"><span></span><span></span><span></span></div>
    </div>`;
  const container = id('messages');
  container.appendChild(wrap);
  container.scrollTop = container.scrollHeight;
  return id_;
}

function removeTypingDots(dotId) {
  document.getElementById(dotId)?.remove();
}

// Remove last assistant message and re-call the API
async function regenReply() {
  const conv = activeConv();
  if (!conv || conv.messages.length < 2) return;

  // Pop last assistant message from state + DOM
  if (conv.messages.at(-1).role === 'assistant') {
    conv.messages.pop();
    const wraps = id('messages').querySelectorAll('.bubble-wrap');
    wraps[wraps.length - 1]?.remove();
  }

  state.isWaiting = true;
  id('send-btn').disabled = true;

  const typingId = showTypingDots();
  try {
    const reply = await callAPI(conv.messages);
    removeTypingDots(typingId);
    const t = nowTime();
    conv.messages.push({ role:'assistant', content:reply, time:t });
    addBubble('assistant', reply, t, true);
    persistConversations();
  } catch (err) {
    removeTypingDots(typingId);
    toast(err.message || 'Regeneration failed', 'error', '✕');
  }

  state.isWaiting = false;
  id('send-btn').disabled = false;
}

function clearChat() {
  const conv = activeConv();
  if (conv) conv.messages = [];
  renderMessages([]);
  persistConversations();
  toast('Conversation cleared', 'info', '◈');
}

function exportChat() {
  const conv = activeConv();
  if (!conv?.messages.length) { toast('Nothing to export', 'error', '✕'); return; }

  const text = conv.messages
    .map(m => `[${m.time}] ${m.role.toUpperCase()}\n${m.content}`)
    .join('\n\n---\n\n');

  downloadFile(text, 'text/plain', conv.title.replace(/\s+/g,'_') + '.txt');
  toast('Chat exported', 'success', '↓');
}

// Lightweight Markdown → HTML converter
// IMPORTANT: HTML is escaped FIRST to prevent XSS, then patterns are applied
function renderMarkdown(text) {
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
    .replace(/`([^`\n]+)`/g,             '<code>$1</code>')
    .replace(/\*\*(.+?)\*\*/g,           '<strong>$1</strong>')
    .replace(/\n/g,                       '<br>');
}


/* ══════════════════════════════════════════════════════════════
   9. API
   ───────────────────────────────────────────────────────────
   callAPI() sends the conversation history to your LLM.

   TO GO LIVE
   ──────────
   1. Delete the "MOCK" block at the bottom of callAPI().
   2. Uncomment the fetch() block.
   3. Your server must accept POST /v1/chat/completions
      with an OpenAI-compatible body.
══════════════════════════════════════════════════════════════ */

async function callAPI(messages) {
  const { apiEndpoint, apiKey, model, temperature, maxTokens, systemPrompt } = state.settings;

  // ── REAL FETCH — uncomment when backend is ready ───────────
  //
  // const res = await fetch(`${apiEndpoint}/chat/completions`, {
  //   method: 'POST',
  //   headers: {
  //     'Content-Type': 'application/json',
  //     ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  //   },
  //   body: JSON.stringify({
  //     model,
  //     temperature,
  //     max_tokens: maxTokens,
  //     messages: [
  //       { role: 'system', content: systemPrompt },
  //       ...messages.map(m => ({ role: m.role, content: m.content })),
  //     ],
  //   }),
  // });
  //
  // if (!res.ok) {
  //   const err = await res.json().catch(() => ({}));
  //   throw new Error(err.error?.message || `HTTP ${res.status}`);
  // }
  //
  // return (await res.json()).choices[0].message.content;
  //
  // ──────────────────────────────────────────────────────────

  // MOCK — simulated delay + keyword-matched replies
  await wait(800 + Math.random() * 700);
  return mockReply(messages.at(-1)?.content || '', model);
}

function mockReply(userMsg, model) {
  const q   = userMsg.toLowerCase();
  const { temperature, queryLimit, apiEndpoint } = state.settings;

  if (q.includes('sql') || q.includes('query') || q.includes('join')) {
    return `Here's an optimised query:\n\n\`\`\`sql\nSELECT c.id, c.title, COUNT(m.id) AS msg_count\nFROM conversations c\nLEFT JOIN messages m ON m.conversation_id = c.id\nWHERE c.created_at > NOW() - INTERVAL '7 days'\nGROUP BY c.id, c.title\nORDER BY msg_count DESC\nLIMIT ${queryLimit};\n\`\`\`\n\nMake sure \`created_at\` is indexed for good performance.`;
  }
  if (q.includes('model') || q.includes('available')) {
    return `Active model: \`${model}\`\n\nOther options:\n- \`gpt-4o\` — best reasoning\n- \`claude-3-opus\` — great analysis\n- \`mistral-large\` — open-weight\n- \`llama-3-70b\` — self-hosted\n\nChange in **Settings → Model**.`;
  }
  if (q.includes('database') || q.includes('db') || q.includes('summar')) {
    return `**Database snapshot:**\n\n- 10 conversations (7 active)\n- 8 messages indexed\n- 5 documents uploaded\n- 4 users\n\nWant me to run a query or generate a full report?`;
  }
  if (q.includes('python') || q.includes('code') || q.includes('function')) {
    return `\`\`\`python\ndef chat(prompt):\n    import requests\n    r = requests.post(\n        "${apiEndpoint}/chat/completions",\n        headers={"Authorization": "Bearer YOUR_KEY"},\n        json={"model":"${model}", "temperature":${temperature},\n              "messages":[{"role":"user","content":prompt}]},\n        timeout=60,\n    )\n    r.raise_for_status()\n    return r.json()["choices"][0]["message"]["content"]\n\`\`\``;
  }

  const generic = [
    `Running \`${model}\` (temp: ${temperature}). How can I help?`,
    `I have access to your database and can run queries. What would you like to know?`,
    `Ready. Want me to generate a report, run a query, or explain something?`,
  ];
  return generic[Math.floor(Math.random() * generic.length)];
}


/* ══════════════════════════════════════════════════════════════
   10. SETTINGS
══════════════════════════════════════════════════════════════ */

// Push state.settings into every form field
function syncFormToState() {
  const s = state.settings;
  set('s-endpoint',    s.apiEndpoint);
  set('s-key',         s.apiKey);
  set('s-model',       s.model);
  set('s-temp',        s.temperature);
  set('s-max-tokens',  s.maxTokens);
  set('s-db-url',      s.dbUrl);
  set('s-db-inject',   s.dbInject,    'checked');
  set('s-query-limit', s.queryLimit);
  set('s-stream',      s.stream,      'checked');
  set('s-save-history',s.saveHistory, 'checked');
  set('s-show-tokens', s.showTokens,  'checked');
  id('s-temp-val').textContent = s.temperature.toFixed(2);
  updateModelLabel(s.model);
}

// Read every form field → state.settings → localStorage
function saveSettings() {
  const s = state.settings;
  s.apiEndpoint  = id('s-endpoint').value.trim();
  s.apiKey       = id('s-key').value.trim();
  s.model        = id('s-model').value;
  s.temperature  = parseFloat(id('s-temp').value);
  s.maxTokens    = parseInt(id('s-max-tokens').value, 10);
  s.dbUrl        = id('s-db-url').value.trim();
  s.queryLimit   = parseInt(id('s-query-limit').value, 10);
  s.dbInject     = id('s-db-inject').checked;
  s.stream       = id('s-stream').checked;
  s.saveHistory  = id('s-save-history').checked;
  s.showTokens   = id('s-show-tokens').checked;

  updateModelLabel(s.model);
  persistSettings();
  toast('Settings saved', 'success', '✓');
}

// Update the topbar badge and the chat-input model pill
function updateModelLabel(model) {
  id('model-label').textContent  = model;
  id('topbar-model').textContent = model;
}

// Simulated connection test — replace with a real health-check fetch()
async function testConnection() {
  const btn  = id('test-btn');
  const desc = id('conn-status');

  btn.textContent = 'Testing…';
  btn.disabled    = true;
  desc.textContent = 'Connecting…';
  desc.style.color = 'var(--text-3)';

  await wait(1400); // simulated round-trip

  const ok = id('s-endpoint').value.trim().startsWith('http');
  btn.textContent = 'Test connection';
  btn.disabled    = false;

  if (ok) {
    desc.textContent = '● Connected';
    desc.style.color = 'var(--green)';
    toast('Connection successful', 'success', '✓');
  } else {
    desc.textContent = '● Failed — check URL';
    desc.style.color = 'var(--red)';
    toast('Connection failed', 'error', '✕');
  }
}

function openPromptModal() {
  openModal({
    title:   'System Prompt',
    sub:     "Prepended to every conversation to shape the model's behaviour.",
    fields:  [{ label:'Prompt', type:'textarea', value:state.settings.systemPrompt }],
    onSave: (vals) => {
      state.settings.systemPrompt = vals[0];
      persistSettings();
      toast('System prompt updated', 'success', '✓');
    },
  });
}


/* ══════════════════════════════════════════════════════════════
   11. DATABASE
   ───────────────────────────────────────────────────────────
   Data flow:
     loadTable(name)   → deep-copy mock rows → renderTable()
     searchTable(q)    → filter rows → reset page → renderTable()
     renderTable()     → slice to page → build HTML → bind buttons
     editRow / delRow  → mutate arrays → renderTable()
══════════════════════════════════════════════════════════════ */

function loadTable(name) {
  state.dbTable    = name;
  const tbl        = MOCK_DB[name];
  if (!tbl) return;

  // Deep-copy so edits don't mutate MOCK_DB
  state.dbAllRows  = tbl.rows.map(r => [...r]);
  state.dbFiltered = [...state.dbAllRows];
  state.dbPage     = 0;

  // Build column headers
  id('db-thead').innerHTML =
    '<tr>' + tbl.cols.map(c => `<th>${c}</th>`).join('') + '</tr>';

  renderTable();
}

function renderTable() {
  const cols    = MOCK_DB[state.dbTable].cols;
  const siCol   = cols.indexOf('Status');  // column that gets badge styling
  const start   = state.dbPage * state.dbPageSize;
  const pageRows= state.dbFiltered.slice(start, start + state.dbPageSize);
  const tbody   = id('db-tbody');

  tbody.innerHTML = pageRows.map((row, localIdx) =>
    '<tr>' +
    row.map((cell, ci) => {
      if (cols[ci] === 'Actions') {
        const absIdx = start + localIdx;
        return `<td class="row-actions">
          <button class="row-btn"           data-row="${absIdx}">✎</button>
          <button class="row-btn is-delete" data-row="${absIdx}">✕</button>
        </td>`;
      }
      if (ci === 0)      return `<td class="td-id">${safe(cell)}</td>`;
      if (ci === siCol)  return `<td><span class="badge badge-${cell}">${cell}</span></td>`;
      return `<td>${safe(String(cell))}</td>`;
    }).join('') +
    '</tr>'
  ).join('');

  // Bind buttons after rendering (they're new DOM nodes)
  tbody.querySelectorAll('.row-btn:not(.is-delete)').forEach(btn => {
    btn.addEventListener('click', () => editRow(+btn.dataset.row));
  });
  tbody.querySelectorAll('.row-btn.is-delete').forEach(btn => {
    btn.addEventListener('click', () => delRow(+btn.dataset.row));
  });

  // Pagination
  const total    = state.dbFiltered.length;
  const pages    = Math.ceil(total / state.dbPageSize);
  id('db-count').textContent = `${total} record${total !== 1 ? 's' : ''}`;

  const pagesEl  = id('page-btns');
  pagesEl.innerHTML = Array.from({length: pages}, (_, i) =>
    `<button class="page-btn ${i === state.dbPage ? 'active' : ''}" data-pg="${i}">${i+1}</button>`
  ).join('');

  pagesEl.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.dbPage = +btn.dataset.pg; renderTable(); });
  });
}

function searchTable(q) {
  const lower      = q.toLowerCase();
  state.dbFiltered = state.dbAllRows.filter(row =>
    row.some(cell => String(cell).toLowerCase().includes(lower))
  );
  state.dbPage = 0;
  renderTable();
}

function refreshTable() {
  id('db-search').value = '';
  loadTable(state.dbTable);
  toast('Table refreshed', 'success', '↻');
}

function exportCSV() {
  const cols = MOCK_DB[state.dbTable].cols.filter(c => c !== 'Actions');
  const rows = state.dbFiltered.map(row =>
    row.slice(0, cols.length).map(c => `"${c}"`).join(',')
  );
  downloadFile([cols.join(','), ...rows].join('\n'), 'text/csv', state.dbTable + '.csv');
  toast('CSV exported', 'success', '↓');
}

function openAddModal() {
  const editable = MOCK_DB[state.dbTable].cols
    .filter(c => c !== 'ID' && c !== 'Actions' && c !== 'Status');

  openModal({
    title:   'Add Record',
    sub:     `New entry in <strong>${state.dbTable}</strong>`,
    fields:  editable.map(c => ({ label:c, type:'input', value:'' })),
    onSave: (vals) => {
      const prefix  = state.dbTable[0];
      const newId   = `${prefix}_${String(state.dbAllRows.length + 1).padStart(3,'0')}`;
      const today   = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric'});
      const maxCols = MOCK_DB[state.dbTable].cols.length - 1; // -1 for Actions
      const newRow  = [newId, ...vals, 'active', today].slice(0, maxCols);
      state.dbAllRows.push(newRow);
      state.dbFiltered = [...state.dbAllRows];
      state.dbPage = Math.max(0, Math.ceil(state.dbFiltered.length / state.dbPageSize) - 1);
      renderTable();
      toast('Record added', 'success', '✓');
    },
  });
}

function editRow(idx) {
  const row  = state.dbFiltered[idx];
  const cols = MOCK_DB[state.dbTable].cols.filter(c => c !== 'Actions');
  openModal({
    title:   'Edit Record',
    sub:     `Editing <strong>${safe(row[0])}</strong> in <strong>${state.dbTable}</strong>`,
    fields:  cols.map((c, i) => ({ label:c, type:'input', value:row[i] || '' })),
    onSave: (vals) => {
      cols.forEach((_, i) => { state.dbFiltered[idx][i] = vals[i]; });
      renderTable();
      toast('Record updated', 'success', '✓');
    },
  });
}

function delRow(idx) {
  const rowId      = state.dbFiltered[idx][0];
  state.dbAllRows  = state.dbAllRows.filter(r => r[0] !== rowId);
  state.dbFiltered = state.dbFiltered.filter(r => r[0] !== rowId);
  const maxPage    = Math.max(0, Math.ceil(state.dbFiltered.length / state.dbPageSize) - 1);
  if (state.dbPage > maxPage) state.dbPage = maxPage;
  renderTable();
  toast('Record deleted', 'info', '✕');
}


/* ══════════════════════════════════════════════════════════════
   12. HISTORY
══════════════════════════════════════════════════════════════ */

function renderHistoryGrid(items) {
  const grid = id('history-grid');
  if (!items.length) {
    grid.innerHTML = `<p style="color:var(--text-3);font-size:var(--text-sm)">No history found.</p>`;
    return;
  }
  grid.innerHTML = items.map(h => `
    <div class="h-card" data-id="${h.id}">
      <p class="h-card-title">${safe(h.title)}</p>
      <p class="h-card-preview">${safe(h.preview)}</p>
      <div class="h-card-footer">
        <span class="h-card-date">${h.date}</span>
        <span class="badge badge-accent">${h.type === 'db' ? '⬡ DB' : '◉ ' + h.model}</span>
      </div>
    </div>`).join('');

  grid.querySelectorAll('.h-card').forEach(card => {
    card.addEventListener('click', () => {
      toast('Loading conversation…', 'info', '◷');
      showPage('chat');
    });
  });
}

function filterHistory(type) {
  const map = {
    all:   MOCK_HISTORY,
    chat:  MOCK_HISTORY.filter(h => h.type === 'chat'),
    db:    MOCK_HISTORY.filter(h => h.type === 'db'),
    today: MOCK_HISTORY.slice(0, 2),
    week:  MOCK_HISTORY.slice(0, 5),
  };
  renderHistoryGrid(map[type] ?? MOCK_HISTORY);
}


/* ══════════════════════════════════════════════════════════════
   13. MODAL
   ───────────────────────────────────────────────────────────
   openModal({ title, sub, fields, onSave })
     fields: [{ label:string, type:'input'|'textarea', value:string }]
     onSave: (values:string[]) => void   ← values are in field order
══════════════════════════════════════════════════════════════ */

function openModal({ title, sub, fields, onSave }) {
  id('modal-title').textContent = title;
  id('modal-sub').innerHTML     = sub;      // innerHTML allows <strong>
  state.modalOnSave             = onSave;

  id('modal-body').innerHTML = fields.map((f, i) => `
    <div class="modal-field">
      <label class="label" for="mf-${i}">${safe(f.label)}</label>
      ${f.type === 'textarea'
        ? `<textarea class="input" id="mf-${i}" rows="5">${safe(f.value)}</textarea>`
        : `<input    class="input" id="mf-${i}" type="text" value="${safe(f.value)}">`
      }
    </div>`).join('');

  id('modal-backdrop').classList.add('open');

  // Auto-focus the first field
  setTimeout(() => id('modal-body').querySelector('input,textarea')?.focus(), 60);
}

function closeModal() {
  id('modal-backdrop').classList.remove('open');
  state.modalOnSave = null;
}

function confirmModal() {
  if (state.modalOnSave) {
    const values = [...id('modal-body').querySelectorAll('.input')].map(el => el.value);
    state.modalOnSave(values);
  }
  closeModal();
}


/* ══════════════════════════════════════════════════════════════
   14. TOAST
   toast(message, type, icon)
   type: 'success' | 'error' | 'info' | ''
   Auto-dismisses after 3 s. User can click × to close early.
══════════════════════════════════════════════════════════════ */

function toast(message, type = '', icon = '◈') {
  const el   = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span>${safe(message)}</span>
    <button class="toast-close" aria-label="Close">×</button>`;

  el.querySelector('.toast-close').addEventListener('click', () => dismissToast(el));
  id('toasts').appendChild(el);
  setTimeout(() => dismissToast(el), 3000);
}

function dismissToast(el) {
  el.style.transition = 'opacity .18s, transform .18s';
  el.style.opacity    = '0';
  el.style.transform  = 'translateX(10px)';
  setTimeout(() => el.remove(), 200);
}


/* ══════════════════════════════════════════════════════════════
   15. UTILITIES
   Tiny helpers used throughout the file.
   Kept at the bottom so they don't clutter the main logic.
══════════════════════════════════════════════════════════════ */

// Short alias for document.getElementById
function id(elementId) { return document.getElementById(elementId); }

// Escape HTML entities → prevents XSS when inserting user text into innerHTML
function safe(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Set input .value or .checked (prop defaults to 'value')
function set(elementId, value, prop = 'value') {
  const el = id(elementId);
  if (el) el[prop] = value;
}

// Current time as HH:MM for message timestamps
function nowTime() {
  return new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
}

// Grow a <textarea> to fit its content, up to 160 px tall
function autoGrow(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = Math.min(textarea.scrollHeight, 160) + 'px';
}

// Promise-based delay (used to simulate network latency in the mock API)
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

// Trigger a browser file download
function downloadFile(content, mime, filename) {
  const a  = document.createElement('a');
  a.href   = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = filename;
  a.click();
}
