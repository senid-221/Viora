/* Viora API client — live mode with graceful demo fallback. */
(() => {
  const cfg = window.VIORA_CONFIG;

  async function request(path, { method = "GET", body, timeoutMs = cfg.requestTimeoutMs, retries = 1 } = {}) {
    let lastErr;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(cfg.apiBase + path, {
          method,
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`API ${res.status}`);
        return await res.json();
      } catch (err) {
        lastErr = err;
        if (method !== "GET" || attempt === retries) break;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr;
  }

  async function detectMode() {
    try {
      const res = await request("/health", { timeoutMs: cfg.probeTimeoutMs, retries: 0 });
      return res.status === "ok" ? "live" : "demo";
    } catch {
      return "demo";
    }
  }

  const getProfile = () => request("/profile");
  const getHealthSummary = () => request("/health/summary");
  const getMetrics = () => request("/health/metrics?range=today");

  /* POST /chat/messages → SSE stream of {type:"token"|"done"} events. */
  async function streamChat(message, conversationId, { onToken, onDone, onError }) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch(cfg.apiBase + "/chat/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ message, conversationId }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) throw new Error(`Chat API ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let doneData = null;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          let evt;
          try { evt = JSON.parse(line.slice(5).trim()); } catch { continue; }
          if (evt.type === "token") onToken(evt.text);
          else if (evt.type === "done") doneData = evt;
        }
      }
      onDone(doneData || {});
    } catch (err) {
      onError(err);
    } finally {
      clearTimeout(timer);
    }
  }

  window.VioraAPI = { detectMode, getProfile, getHealthSummary, getMetrics, streamChat };
})();