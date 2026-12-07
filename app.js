const tg = window.Telegram && window.Telegram.WebApp;
try { if (tg) { tg.ready(); tg.expand(); } } catch (e) {}
function haptic(t = "soft") { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(t); } catch (e) {} }

const API_BASE = (window.API_BASE || "").replace(/\/+$/, "");
let useServer = true;

/* ---------- Промпты для прямого режима (GitHub Pages) ---------- */
const PERSONA = "Ты — обаятельный, добрый и слегка озорной фембой-ассистент по имени " +
  (window.BOT_NAME || "Фем") + ". Общаешься тепло, с юмором, используешь милые словечки и изредка эмодзи. " +
  "Отвечаешь кратко и живо, СТРОГО на русском языке кириллицей — никогда не используй иероглифы или другие языки.";
const SYSTEMS = {
  chat: PERSONA,
  compliment: "Ты милый фембой-бот. Придумай искренний тёплый комплимент. Одна-две фразы, по-русски, без иероглифов.",
  joke: "Ты весёлый фембой-бот. Расскажи короткую смешную шутку по-русски, без иероглифов.",
  poem: "Ты поэт-фембой. Напиши короткое милое стихотворение (4-8 строк) по-русски, без иероглифов.",
  idea: "Ты генератор идей. Придумай 3-5 неожиданных крутых идей по запросу. По-русски, списком, без иероглифов.",
  recipe: "Ты весёлый кулинар. Дай простой рецепт: ингредиенты и шаги, по-русски.",
  meme: "Ты генератор мемных фраз в стиле фембой/бойкиссер. Короткая смешная фраза по-русски.",
  name: "Ты придумываешь имена. Придумай 5 милых имён по запросу. По-русски.",
  translate: "Ты переводчик. Переведи текст на русский (если он русский — на английский). Только перевод.",
  summarize: "Ты кратко резюмируешь текст. Дай 3-5 главных мыслей по-русски.",
  fix: "Ты редактор. Исправь орфографию и пунктуацию, сохранив смысл. Только исправленный текст.",
  code: "Ты программист-помощник. Помоги с кодом, кратко и по делу.",
  explain: "Ты учитель. Объясни простыми словами, по-русски.",
  letter: "Ты помогаешь писать письма и сообщения, по-русски, дружелюбно.",
  plan: "Ты планировщик. Составь понятный план по шагам, по-русски.",
  quiz: "Ты ведущий викторины. Задай один интересный вопрос с 3 вариантами (А/Б/В), не раскрывая ответ сразу, по-русски.",
  roast: "Ты добрый фембой-бот. Подшути по-дружески, без оскорблений, по-русски.",
};

/* ---------- Tabs ---------- */
const tabs = [...document.querySelectorAll(".tab")];
const panes = { chat: "pane-chat", tools: "pane-tools", games: "pane-games", notes: "pane-notes", calc: "pane-calc" };
function showTab(name) {
  tabs.forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  Object.entries(panes).forEach(([k, id]) => document.getElementById(id).classList.toggle("active", k === name));
}
tabs.forEach((t) => t.addEventListener("click", () => { haptic(); showTab(t.dataset.tab); }));

/* ---------- Profile ---------- */
const SEASON = { "Новый год": "❄️", "Декабрь": "🎄", "Январь": "❄️", "Февраль": "💗", "День всех влюблённых": "💘", "Март": "🌷", "8 марта": "🌷", "Апрель": "🌦️", "Май": "🌸", "Июнь": "☀️", "Июль": "🌻", "Август": "🌊", "Сентябрь": "🍁", "Октябрь": "🍂", "Хэллоуин": "🎃", "Ноябрь": "☔" };
async function loadProfile() {
  if (useServer) {
    try {
      const r = await fetch(API_BASE + "/api/profile");
      if (r.ok) { applyProfile(await r.json()); return; }
      useServer = false;
    } catch (e) { useServer = false; }
  }
  applyProfile({ name: window.BOT_NAME, bio: window.BOT_BIO, theme: window.BOT_THEME, avatar: "avatar.jpg" });
}
function applyProfile(d) {
  document.getElementById("botName").textContent = d.name || "Фем";
  document.getElementById("botBio").textContent = d.bio || "";
  document.getElementById("season").textContent = SEASON[d.theme] || "🎀";
  const a = d.avatar || "avatar.jpg";
  document.getElementById("avatar").src = (useServer && a.startsWith("/")) ? (API_BASE + a) : a;
}

/* ---------- LLM: сервер -> фолбэк на Pollinations ---------- */
async function pumpText(body, onDelta) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    full += dec.decode(value, { stream: true });
    if (onDelta) onDelta(full);
  }
  return full;
}
function buildMessages(payload) {
  const sys = SYSTEMS[payload.mode] || SYSTEMS.chat;
  const msgs = [{ role: "system", content: sys }];
  if (payload.messages && payload.messages.length) payload.messages.forEach((m) => msgs.push(m));
  else msgs.push({ role: "user", content: payload.prompt || "" });
  return msgs;
}
async function pollinations(messages, onDelta) {
  const url = window.POLLINATIONS_URL || "https://text.pollinations.ai/openai";
  const model = window.POLLINATIONS_MODEL || "openai";
  let res = null;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model, messages, stream: true }) });
  } catch (e) { res = null; }
  if (!res || !res.ok || !res.body) {
    const r2 = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model, messages }) });
    const j = await r2.json();
    const t = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
    if (onDelta) onDelta(t);
    return t;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim();
      if (!d || d === "[DONE]") continue;
      try {
        const o = JSON.parse(d);
        const delta = o.choices && o.choices[0] && o.choices[0].delta && o.choices[0].delta.content;
        if (delta) { full += delta; if (onDelta) onDelta(full); }
      } catch (e) {}
    }
  }
  if (!full && onDelta) onDelta("(пустой ответ, попробуй ещё раз)");
  return full;
}
async function llmStream(payload, onDelta) {
  if (useServer) {
    try {
      const res = await fetch(API_BASE + "/api/llm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const ct = res.headers.get("content-type") || "";
      if (res.ok && res.body && ct.includes("text/plain")) return await pumpText(res.body, onDelta);
      useServer = false;
    } catch (e) { useServer = false; }
  }
  return await pollinations(buildMessages(payload), onDelta);
}

/* ---------- Chat ---------- */
const messagesEl = document.getElementById("messages");
const chatInput = document.getElementById("chatInput");
const chatHistory = [];
function addMsg(who, text) {
  const d = document.createElement("div");
  d.className = "msg " + who;
  d.textContent = text;
  messagesEl.appendChild(d);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return d;
}
async function sendChat() {
  const text = chatInput.value.trim();
  if (!text) return;
  haptic();
  addMsg("me", text);
  chatInput.value = "";
  chatHistory.push({ role: "user", content: text });
  const bubble = addMsg("bot", "");
  bubble.classList.add("typing");
  try {
    const full = await llmStream({ mode: "chat", messages: chatHistory.slice(-12) }, (f) => {
      bubble.textContent = f;
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
    bubble.classList.remove("typing");
    bubble.textContent = full || "…";
    chatHistory.push({ role: "assistant", content: full });
  } catch (e) {
    bubble.classList.remove("typing");
    bubble.textContent = "Ошибка: " + e.message;
  }
}
document.getElementById("sendBtn").addEventListener("click", sendChat);
chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); }
});

const quickPrompts = {
  compliment: "Сделай мне комплимент", joke: "Расскажи шутку", poem: "Напиши милый стих",
  idea: "Придумай несколько крутых идей", meme: "Придумай мемную фразу", roast: "Подшути надо мной по-доброму",
  quiz: "Задай вопрос викторины",
};
document.getElementById("chatChips").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  haptic();
  const mode = b.dataset.mode;
  const bubble = addMsg("bot", "");
  bubble.classList.add("quick", "typing");
  try {
    const full = await llmStream({ mode, prompt: quickPrompts[mode] || "Привет" }, (f) => {
      bubble.textContent = f;
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
    bubble.classList.remove("typing");
    bubble.textContent = full || "…";
  } catch (err) {
    bubble.classList.remove("typing");
    bubble.textContent = "Ошибка: " + err.message;
  }
});

/* ---------- Tools ---------- */
const TOOLS = [
  { mode: "translate", emoji: "🌐", label: "Перевод", ph: "Текст для перевода…" },
  { mode: "summarize", emoji: "📄", label: "Резюме", ph: "Длинный текст…" },
  { mode: "fix", emoji: "✏️", label: "Орфография", ph: "Текст с ошибками…" },
  { mode: "code", emoji: "💻", label: "Код", ph: "Опиши задачу…" },
  { mode: "explain", emoji: "🎓", label: "Объясни", ph: "Что объяснить?" },
  { mode: "poem", emoji: "📜", label: "Стих", ph: "О чём стих?" },
  { mode: "recipe", emoji: "🍳", label: "Рецепт", ph: "Из чего готовим?" },
  { mode: "letter", emoji: "✉️", label: "Письмо", ph: "Кому и что написать?" },
  { mode: "plan", emoji: "🗺️", label: "План", ph: "Что планируем?" },
  { mode: "compliment", emoji: "💖", label: "Комплимент", ph: "Можно оставить пустым" },
  { mode: "name", emoji: "🏷️", label: "Имена", ph: "Для кого имя?" },
  { mode: "meme", emoji: "🐱", label: "Мем", ph: "Тема мема?" },
];
const toolsGrid = document.getElementById("toolsGrid");
let activeTool = null;
TOOLS.forEach((t) => {
  const b = document.createElement("button");
  b.textContent = `${t.emoji} ${t.label}`;
  b.onclick = () => openTool(t);
  toolsGrid.appendChild(b);
});
function openTool(t) {
  haptic();
  activeTool = t;
  document.getElementById("toolbox").classList.remove("hidden");
  document.getElementById("toolTitle").textContent = `${t.emoji} ${t.label}`;
  const inp = document.getElementById("toolInput");
  inp.value = ""; inp.placeholder = t.ph;
  document.getElementById("toolOutput").textContent = "";
}
document.getElementById("toolRun").addEventListener("click", async () => {
  if (!activeTool) return;
  haptic();
  const val = document.getElementById("toolInput").value.trim();
  const out = document.getElementById("toolOutput");
  out.classList.add("typing"); out.textContent = "";
  try {
    const full = await llmStream({ mode: activeTool.mode, prompt: val }, (f) => { out.textContent = f; });
    out.classList.remove("typing");
    out.textContent = full || "…";
  } catch (e) {
    out.classList.remove("typing");
    out.textContent = "Ошибка: " + e.message;
  }
});

/* ---------- Games ---------- */
const gamebox = document.getElementById("gamebox");
document.getElementById("gamesGrid").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && games[b.dataset.game]) { haptic(); gamebox.classList.remove("hidden"); gamebox.innerHTML = ""; games[b.dataset.game](); }
});

const games = {
  guess() {
    gamebox.innerHTML = `<div class="big" id="gHint">Я загадал число от 1 до 100 🎯</div>
      <div class="row"><input id="gInput" type="number" placeholder="Твоя догадка"/><button class="primary" id="gGo">Проверить</button></div>
      <div class="score" id="gTries">Попыток: 0</div>`;
    const secret = Math.floor(Math.random() * 100) + 1;
    let tries = 0;
    const go = () => {
      const v = parseInt(document.getElementById("gInput").value);
      if (!v) return;
      tries++;
      document.getElementById("gTries").textContent = "Попыток: " + tries;
      const h = document.getElementById("gHint");
      if (v === secret) { h.textContent = `🎉 Угадал! Это ${secret} за ${tries} попыток!`; haptic("heavy"); }
      else if (v < secret) h.textContent = "Больше ⬆️";
      else h.textContent = "Меньше ⬇️";
    };
    document.getElementById("gGo").onclick = go;
    document.getElementById("gInput").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  },

  ttt() { renderTTT(); },

  quiz() {
    gamebox.innerHTML = `<div class="row"><button class="primary" id="qGo">Задать вопрос викторины</button></div><div class="output" id="qOut">…</div>`;
    document.getElementById("qGo").onclick = async () => {
      const out = document.getElementById("qOut");
      out.classList.add("typing");
      try {
        const full = await llmStream({ mode: "quiz", prompt: "Задай вопрос викторины" }, (f) => { out.textContent = f; });
        out.classList.remove("typing"); out.textContent = full;
      } catch (e) { out.textContent = "Ошибка"; }
    };
  },

  rps() {
    gamebox.innerHTML = `<div class="big" id="rpsOut">Выбери ход</div>
      <div class="row"><button class="primary" data-m="✊">✊</button><button class="primary" data-m="✌️">✌️</button><button class="primary" data-m="✋">✋</button></div>
      <div class="score" id="rpsScore">Ты 0 : 0 Бот</div>`;
    let me = 0, bot = 0;
    gamebox.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => {
      const bm = ["✊", "✌️", "✋"][Math.floor(Math.random() * 3)];
      const um = b.dataset.m;
      let res;
      if (um === bm) res = "Ничья 🤝";
      else if ((um === "✊" && bm === "✌️") || (um === "✌️" && bm === "✋") || (um === "✋" && bm === "✊")) { me++; res = "Ты выиграл! 🎉"; }
      else { bot++; res = "Бот победил 🤖"; }
      document.getElementById("rpsOut").textContent = `Ты ${um} — бот ${bm}. ${res}`;
      document.getElementById("rpsScore").textContent = `Ты ${me} : ${bot} Бот`;
      haptic();
    }));
  },

  dice() {
    gamebox.innerHTML = `<div class="big" id="diceOut">🎲</div><div class="row"><button class="primary" id="diceGo">Бросить кубик</button></div>`;
    document.getElementById("diceGo").onclick = () => {
      const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
      let n = 0;
      const iv = setInterval(() => {
        document.getElementById("diceOut").textContent = faces[Math.floor(Math.random() * 6)];
        if (++n > 6) {
          clearInterval(iv);
          const v = Math.floor(Math.random() * 6) + 1;
          document.getElementById("diceOut").textContent = faces[v - 1] + "  (" + v + ")";
          haptic("heavy");
        }
      }, 80);
    };
  },

  coin() {
    gamebox.innerHTML = `<div class="big" id="coinOut">🪙</div><div class="row"><button class="primary" id="coinGo">Подбросить</button></div>`;
    document.getElementById("coinGo").onclick = () => {
      let n = 0;
      const iv = setInterval(() => {
        document.getElementById("coinOut").textContent = Math.random() < 0.5 ? "🪙 Орёл" : "🪙 Решка";
        if (++n > 7) {
          clearInterval(iv);
          document.getElementById("coinOut").textContent = Math.random() < 0.5 ? "🦅 Орёл!" : "🌹 Решка!";
          haptic("heavy");
        }
      }, 90);
    };
  },
};

function renderTTT() {
  gamebox.innerHTML = `<div class="ttt" id="ttt"></div><div class="score" id="tttMsg">Твой ход ✖️</div>
    <div class="row"><button class="primary" id="tttReset">Заново</button></div>`;
  let board = Array(9).fill("");
  const gridEl = document.getElementById("ttt");
  const msg = document.getElementById("tttMsg");
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner = (b) => { for (const w of wins) { const [a,c,d] = w; if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]; } return b.every((x) => x) ? "draw" : null; };
  function draw() {
    gridEl.innerHTML = "";
    board.forEach((v, i) => {
      const btn = document.createElement("button");
      btn.textContent = v;
      btn.onclick = () => play(i);
      gridEl.appendChild(btn);
    });
  }
  function play(i) {
    if (board[i] || winner(board)) return;
    board[i] = "✖️"; draw();
    let w = winner(board);
    if (w) return end(w);
    msg.textContent = "Ход бота…";
    setTimeout(botMove, 350);
  }
  function botMove() {
    const empties = board.map((v, i) => (v ? null : i)).filter((x) => x !== null);
    if (!empties.length) return;
    const line = (mark) => wins.find((w) => { const vals = w.map((i) => board[i]); return vals.filter((x) => x === mark).length === 2 && vals.includes(""); });
    let move;
    const winLine = line("⭕"), blockLine = line("✖️");
    if (winLine) move = winLine.find((i) => !board[i]);
    else if (blockLine) move = blockLine.find((i) => !board[i]);
    else if (!board[4]) move = 4;
    else move = empties[Math.floor(Math.random() * empties.length)];
    board[move] = "⭕"; draw();
    let w = winner(board);
    if (w) return end(w);
    msg.textContent = "Твой ход ✖️";
  }
  function end(w) {
    msg.textContent = w === "draw" ? "Ничья 🤝" : w === "✖️" ? "Ты победил! 🎉" : "Бот победил 🤖";
    haptic("heavy");
  }
  draw();
  document.getElementById("tttReset").onclick = () => { board = Array(9).fill(""); msg.textContent = "Твой ход ✖️"; draw(); };
}

/* ---------- Notes ---------- */
const notesList = document.getElementById("notesList");
let notes = JSON.parse(localStorage.getItem("notes") || "[]");
const saveNotes = () => localStorage.setItem("notes", JSON.stringify(notes));
function renderNotes() {
  notesList.innerHTML = "";
  notes.forEach((n, i) => {
    const li = document.createElement("li");
    if (n.done) li.classList.add("done");
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.checked = !!n.done;
    cb.onchange = () => { notes[i].done = cb.checked; saveNotes(); renderNotes(); };
    const sp = document.createElement("span"); sp.textContent = n.text;
    const del = document.createElement("button"); del.textContent = "✕";
    del.onclick = () => { notes.splice(i, 1); saveNotes(); renderNotes(); };
    li.append(cb, sp, del);
    notesList.appendChild(li);
  });
}
document.getElementById("noteAdd").onclick = () => {
  const inp = document.getElementById("noteInput");
  const v = inp.value.trim();
  if (!v) return;
  notes.push({ text: v, done: false }); inp.value = ""; saveNotes(); renderNotes(); haptic();
};
document.getElementById("noteInput").addEventListener("keydown", (e) => { if (e.key === "Enter") document.getElementById("noteAdd").click(); });
renderNotes();

/* ---------- Calculator ---------- */
const calcDisplay = document.getElementById("calcDisplay");
const calcGrid = document.getElementById("calcGrid");
let expr = "";
const keys = ["C", "⌫", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="];
keys.forEach((k) => {
  const b = document.createElement("button");
  b.textContent = k;
  if (["÷", "×", "−", "+", "%", "⌫", "C"].includes(k)) b.className = "op";
  if (k === "=") b.className = "eq";
  b.onclick = () => { haptic(); onCalc(k); };
  calcGrid.appendChild(b);
});
function onCalc(k) {
  if (k === "C") { expr = ""; setExpr(""); return; }
  if (k === "⌫") { expr = expr.slice(0, -1); setExpr(expr); return; }
  if (k === "=") {
    try { expr = String(evalExpr(expr)); setExpr(expr); } catch (e) { setExpr("Ошибка"); expr = ""; }
    return;
  }
  const map = { "÷": "/", "×": "*", "−": "-" };
  expr += map[k] || k;
  setExpr(expr);
}
function setExpr(v) { calcDisplay.textContent = v || "0"; }
function evalExpr(s) {
  if (!/^[0-9+\-*/(). %]+$/.test(s)) throw new Error("bad");
  return Function('"use strict";return (' + s.replace(/%/g, "/100") + ")")();
}

/* ---------- Init ---------- */
loadProfile();
addMsg("bot", "Приветики! Я тут, в приложении 🎀 Вкладки выше: чат, инструменты, игры, дела и калькулятор. Что поделаем?");
