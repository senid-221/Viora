const chatLog = document.getElementById("chat-log");
const chatForm = document.getElementById("chat-form");
const chatText = document.getElementById("chat-text");
const chatScreen = document.querySelector(".screen--chat");
const chatPhone = document.getElementById("screen-chat");
const dashPhone = document.getElementById("screen-dashboard");
const modeBadge = document.getElementById("mode-badge");
const chatModeDot = document.getElementById("chat-mode-dot");

let mode = "demo";
let conversationId = null;

/* Demo fallback data — used when the API is unreachable. */
const replies = {
  "Why I am tired?":
    "Your sleep averaged 7h 42m this week — slightly below your 8h goal. Combined with a lower step count yesterday, that could explain the fatigue. Try a consistent bedtime tonight.",
  "Explain my report":
    "Your health score is 86/100, up 4% from last week. Heart rate (72 bpm) and hydration (5/8 glasses) are in range. The main opportunity is sleep consistency.",
  "Check a symptom":
    "Of course. Tell me what you're feeling — for example headache, sore throat, or fatigue — and when it started.",
};

const fallbackReply =
  "Got it. Based on your recent metrics everything looks stable. Would you like me to look deeper into your sleep, activity, or heart rate?";

function scrollLog() {
  chatLog.scrollTop = chatLog.scrollHeight;
}

function addMessage(text, who) {
  const el = document.createElement("div");
  el.className = `msg msg--${who}`;
  el.textContent = text;
  chatLog.appendChild(el);
  scrollLog();
  return el;
}

function addTyping() {
  const el = document.createElement("div");
  el.className = "msg msg--viora msg--typing";
  el.innerHTML = "<i></i><i></i><i></i>";
  chatLog.appendChild(el);
  scrollLog();
  return el;
}

function addError(text, retryFn) {
  const el = document.createElement("div");
  el.className = "msg msg--error";
  el.innerHTML = `<span></span><button type="button">Retry</button>`;
  el.querySelector("span").textContent = text;
  el.querySelector("button").addEventListener("click", () => {
    el.remove();
    retryFn();
  });
  chatLog.appendChild(el);
  scrollLog();
}

/* ---------- Live dashboard rendering ---------- */

function renderBars(svg, series) {
  const n = series.length;
  const gap = 4;
  const w = (110 - gap * (n - 1)) / n;
  svg.innerHTML = "";
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("fill", "var(--ink)");
  series.forEach((v, i) => {
    const h = Math.max(4, v * 32);
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", (i * (w + gap)).toFixed(1));
    r.setAttribute("y", (34 - h).toFixed(1));
    r.setAttribute("width", w.toFixed(1));
    r.setAttribute("height", h.toFixed(1));
    r.setAttribute("rx", Math.min(2.5, w / 2).toFixed(1));
    g.appendChild(r);
  });
  svg.appendChild(g);
}

function renderLine(svg, series, withDots) {
  const n = series.length;
  const pts = series.map((v, i) => [4 + (i * 102) / (n - 1), 30 - v * 26]);
  svg.innerHTML = "";
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(""));
  path.setAttribute("stroke", "var(--ink)");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.appendChild(path);
  if (withDots) {
    [Math.floor(n / 4), Math.floor(n / 2), Math.floor((3 * n) / 4)].forEach((i) => {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", pts[i][0].toFixed(1));
      c.setAttribute("cy", pts[i][1].toFixed(1));
      c.setAttribute("r", "2.6");
      c.setAttribute("fill", "var(--surface)");
      c.setAttribute("stroke", "var(--ink)");
      c.setAttribute("stroke-width", "1.8");
      svg.appendChild(c);
    });
  }
}

function renderMetrics(m) {
  const card = (key) => document.querySelector(`[data-metric="${key}"]`);

  card("steps").querySelector(".stat-card__value").textContent = m.steps.value.toLocaleString("en-US");
  renderBars(card("steps").querySelector(".stat-card__chart"), m.steps.series);

  card("heartRate").querySelector(".stat-card__value").innerHTML =
    `${m.heartRate.value} <small></small>`;
  card("heartRate").querySelector("small").textContent = m.heartRate.unit;
  renderLine(card("heartRate").querySelector(".stat-card__chart"), m.heartRate.series, false);

  card("sleep").querySelector(".stat-card__value").innerHTML =
    `${m.sleep.hours}<small>h</small> ${m.sleep.minutes}<small>m</small>`;
  renderBars(card("sleep").querySelector(".stat-card__chart"), m.sleep.series);

  card("water").querySelector(".stat-card__value").innerHTML =
    `${m.water.glasses}/${m.water.goal} <small>glass</small>`;
  renderLine(card("water").querySelector(".stat-card__chart"), m.water.series, true);
}

async function loadDashboard() {
  const [profile, summary, metrics] = await Promise.all([
    VioraAPI.getProfile(),
    VioraAPI.getHealthSummary(),
    VioraAPI.getMetrics(),
  ]);

  const greeting = document.getElementById("dash-greeting");
  greeting.innerHTML = "Hello,<br />";
  greeting.append(document.createTextNode(`${profile.name}!`));

  document.querySelector(".dash-header__date").firstChild.textContent = profile.dateLabel + " ";
  if (profile.avatarUrl) document.querySelector(".dash-header__avatar").src = profile.avatarUrl;

  document.getElementById("score-value").innerHTML = `${summary.score}<small>/${summary.outOf}</small>`;
  document.getElementById("score-delta").lastChild.textContent = ` ${Math.abs(summary.deltaPct).toFixed(2)}%`;
  if (summary.note) document.getElementById("score-note").textContent = summary.note;

  renderMetrics(metrics);
}

/* ---------- Mode detection ---------- */

function setMode(next) {
  mode = next;
  modeBadge.classList.toggle("is-live", next === "live");
  modeBadge.querySelector("span").textContent = next === "live" ? "Live API" : "Demo data";
  chatModeDot.classList.toggle("is-live", next === "live");
  chatModeDot.title = next === "live" ? "Connected to API" : "Demo mode — API offline";
}

async function init() {
  setMode(await VioraAPI.detectMode());
  if (mode === "live") {
    document.querySelectorAll(".stat-card__value, .score-card__value").forEach((el) => el.classList.add("is-loading"));
    try {
      await loadDashboard();
    } catch {
      setMode("demo");
    } finally {
      document.querySelectorAll(".is-loading").forEach((el) => el.classList.remove("is-loading"));
    }
  }
}

/* ---------- Chat ---------- */

function sendMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  chatScreen.classList.add("is-conversing");
  addMessage(clean, "user");

  if (mode === "live") {
    const typing = addTyping();
    let bubble = null;
    VioraAPI.streamChat(clean, conversationId, {
      onToken(t) {
        if (!bubble) {
          typing.remove();
          bubble = addMessage("", "viora");
        }
        bubble.textContent += t;
        scrollLog();
      },
      onDone(evt) {
        typing.remove();
        if (evt.conversationId) conversationId = evt.conversationId;
        if (!bubble) addMessage(fallbackReply, "viora");
      },
      onError() {
        typing.remove();
        if (bubble) bubble.remove();
        addError("Couldn't reach Viora. Check your connection.", () => sendMessage(clean));
      },
    });
    return;
  }

  const typing = addTyping();
  setTimeout(() => {
    typing.remove();
    addMessage(replies[clean] || fallbackReply, "viora");
  }, 900);
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(chatText.value);
  chatText.value = "";
});

document.querySelectorAll("[data-prompt]").forEach((btn) => {
  btn.addEventListener("click", () => sendMessage(btn.dataset.prompt));
});

document.querySelectorAll(".tabbar__tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tabbar__tab").forEach((t) => {
      t.classList.remove("is-active");
      t.removeAttribute("aria-current");
    });
    tab.classList.add("is-active");
    tab.setAttribute("aria-current", "page");
  });
});

function revealPhone(phone) {
  phone.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
}

document.getElementById("btn-get-started").addEventListener("click", () => revealPhone(dashPhone));

document.getElementById("btn-ask-viora").addEventListener("click", () => {
  revealPhone(chatPhone);
  setTimeout(() => chatText.focus({ preventScroll: true }), 450);
});

init();