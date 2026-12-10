const chatLog = document.getElementById("chat-log");
const chatForm = document.getElementById("chat-form");
const chatText = document.getElementById("chat-text");
const chatScreen = document.querySelector(".screen--chat");
const chatPhone = document.getElementById("screen-chat");
const dashPhone = document.getElementById("screen-dashboard");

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

function sendMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  chatScreen.classList.add("is-conversing");
  addMessage(clean, "user");

  const typing = document.createElement("div");
  typing.className = "msg msg--viora msg--typing";
  typing.innerHTML = "<i></i><i></i><i></i>";
  chatLog.appendChild(typing);
  scrollLog();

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