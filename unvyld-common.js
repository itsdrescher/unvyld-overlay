/* UNVYLD – gemeinsame Helfer für Start-, Pause-, Ende-Bildschirm und Ziel-Balken.
   Verbindung zu Streamer.bot, Chat-Nachrichten auslesen, Mods erkennen, Werte aus dem Fitness-Overlay lesen. */
(function () {
  const C = (typeof CONFIG !== "undefined") ? CONFIG : {};
  const U = window.UNVYLD = {};

  U.params = new URLSearchParams(location.search);
  U.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Chat-Nachricht: Text, Name, Mod?
  U.chat = function (d) {
    d = d || {};
    const m = d.message && typeof d.message === "object" ? d.message : {};
    // je nach Streamer.bot-Version steht der Text an anderer Stelle
    const text = String((typeof d.message === "string" ? d.message : m.message) ?? d.text ?? "").trim();
    const name = m.displayName || m.username || d.user?.name || d.user?.login || d.displayName || "";
    const role = Number(m.role ?? d.user?.role ?? 0);
    const badges = (m.badges || d.user?.badges || []).map(b => String(b.name || b.setId || b).toLowerCase());
    const owner = String((C.cam && C.cam.name) || "").toLowerCase();
    const isMod = role >= 3 || badges.includes("broadcaster") || badges.includes("moderator")
      || !!(d.user?.moderator || d.user?.broadcaster || m.isModerator || m.isBroadcaster) || (!!owner && name.toLowerCase() === owner);
    return { text, name, isMod, color: m.color || d.user?.color || "" };
  };

  // Werte des Abends aus dem Fitness-Overlay (gleicher Speicher in OBS)
  U.fitnessState = function () {
    try { return JSON.parse(localStorage.getItem("fitness-xp-v1")) || {}; } catch (e) { return {}; }
  };
  U.challengeTotals = function () {
    const out = [];
    for (const [key, g] of Object.entries(C.games || {})) {
      const k = key === "gta" ? "unvyld-challenge-counts-v1" : "unvyld-challenge-counts-v1-" + key;
      try {
        const st = JSON.parse(localStorage.getItem(k));
        const n = st && st.counts ? Object.values(st.counts).reduce((a, b) => a + b, 0) : 0;
        if (n > 0) out.push({ key, title: g.group, n, reps: st.reps || 0 });
      } catch (e) {}
    }
    return out;
  };

  // Socials-Liste (aus fitness-config.js → socials.items)
  U.socials = () => (C.socials && C.socials.items) || [];

  // Countdown "mm:ss" ab Seitenstart
  U.countdown = function (el, minutes, doneText) {
    if (!minutes || minutes <= 0) { el.textContent = ""; return; }
    const end = Date.now() + minutes * 60000;
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      el.textContent = s > 0 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : doneText;
      if (s > 0) setTimeout(tick, 250);
    };
    tick();
  };

  // Streamer.bot verbinden: U.connect({ chat: fn, custom: fn })
  U.connect = function (handlers) {
    if (U.params.has("demo") || typeof StreamerbotClient === "undefined") return null;
    const opts = { host: C.streamerbot?.host || "127.0.0.1", port: C.streamerbot?.port || 8080, endpoint: "/", autoReconnect: true };
    if (C.streamerbot?.password) opts.password = C.streamerbot.password;
    const client = new StreamerbotClient(opts);
    if (handlers.chat) client.on("Twitch.ChatMessage", ({ data }) => { try { handlers.chat(data || {}); } catch (e) { console.error(e); } });
    if (handlers.custom) client.on("General.Custom", ({ data }) => {
      let d = data;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { return; } }
      try { handlers.custom(d && d.data && !d.ziel ? d.data : d); } catch (e) { console.error(e); }
    });
    return client;
  };

  // Kleine Chatbox: U.chatBox(element, max)
  U.chatBox = function (el, max) {
    const ignore = (C.ignoreUsers || []).map(x => x.toLowerCase());
    return function (d) {
      const c = U.chat(d);
      if (!c.text || ignore.includes(c.name.toLowerCase())) return;
      if (c.text.startsWith("!")) return;
      const row = document.createElement("div");
      row.className = "msg";
      row.innerHTML = `<b style="color:${U.esc(c.color || "#d4ff1e")}">${U.esc(c.name)}</b> ${U.esc(c.text)}`;
      el.appendChild(row);
      while (el.children.length > (max || 6)) el.removeChild(el.firstChild);
    };
  };
})();
