/* Viora dev mock server — implements api/openapi.yaml for local frontend work.
   Not a production backend. Run: node server/mock-server.mjs  (port 8787) */

import http from "node:http";

const PORT = process.env.PORT || 8787;
const BASE = "/api/v1";

const profile = {
  name: "David Peterson",
  avatarUrl: "assets/avatar.jpg",
  plan: "Pro",
  dateLabel: "Mon, Sep 14",
};

const summary = {
  score: 86,
  outOf: 100,
  deltaPct: 4.0,
  note: "More than +4.00% than last week.",
};

const metrics = {
  steps: { value: 6824, series: [0.5, 0.75, 0.38, 0.88, 0.56, 0.31, 0.69, 1.0, 0.47, 0.78, 0.34, 0.63] },
  heartRate: { value: 72, unit: "bpm", series: [0.3, 0.3, 0.55, 0.15, 0.95, 0.1, 0.6, 0.3, 0.3, 0.5, 0.2, 0.85, 0.25, 0.5, 0.3] },
  sleep: { hours: 7, minutes: 42, series: [0.69, 0.44, 0.94, 0.56, 0.31, 0.81, 0.5, 0.69, 0.25, 0.88, 0.53, 0.38] },
  water: { glasses: 5, goal: 8, series: [0.2, 0.45, 0.35, 0.8, 0.5, 0.65, 0.4, 0.7] },
};

const cannedReplies = {
  "Why I am tired?":
    "Your sleep averaged 7h 42m this week — slightly below your 8h goal. Combined with a lower step count yesterday, that could explain the fatigue. Try a consistent bedtime tonight.",
  "Explain my report":
    "Your health score is 86/100, up 4% from last week. Heart rate (72 bpm) and hydration (5/8 glasses) are in range. The main opportunity is sleep consistency.",
  "Check a symptom":
    "Of course. Tell me what you're feeling — for example headache, sore throat, or fatigue — and when it started.",
};

const fallbackReply =
  "Got it. Based on your recent metrics everything looks stable. Would you like me to look deeper into your sleep, activity, or heart rate?";

function json(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 1e5) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch (e) { reject(e); } });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  const path = req.url.split("?")[0];

  if (req.method === "GET" && path === BASE + "/health") return json(res, 200, { status: "ok" });
  if (req.method === "GET" && path === BASE + "/profile") return json(res, 200, profile);
  if (req.method === "GET" && path === BASE + "/health/summary") return json(res, 200, summary);
  if (req.method === "GET" && path === BASE + "/health/metrics") return json(res, 200, metrics);

  if (req.method === "POST" && path === BASE + "/chat/messages") {
    let body;
    try { body = await readBody(req); } catch { return json(res, 400, { error: "Invalid JSON" }); }
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 2000) return json(res, 400, { error: "message is required (1-2000 chars)" });

    const reply = cannedReplies[message] || fallbackReply;
    const conversationId = body.conversationId || "conv-" + Date.now().toString(36);

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    const words = reply.split(" ");
    let i = 0;
    let closed = false;
    const timer = setInterval(() => {
      if (closed) return clearInterval(timer);
      if (i < words.length) {
        const text = (i ? " " : "") + words[i++];
        res.write(`data: ${JSON.stringify({ type: "token", text })}\n\n`);
      } else {
        res.write(`data: ${JSON.stringify({ type: "done", conversationId })}\n\n`);
        clearInterval(timer);
        res.end();
      }
    }, 35);
    res.on("close", () => { closed = true; clearInterval(timer); });
    return;
  }

  json(res, 404, { error: "Not found" });
});

server.listen(PORT, () => {
  console.log(`Viora mock API listening on http://localhost:${PORT}${BASE}`);
});