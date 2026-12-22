export function chat(send) {
  const drawer = document.createElement("div");
  drawer.id = "chatPanel";
  drawer.hidden = true;
  drawer.innerHTML =
    '<div class="row"><h2>Partiechat</h2><button class="close" aria-label="Schließen">✕</button></div><div id="messages" aria-live="polite"></div><div id="quick"></div><form><input aria-label="Nachricht" placeholder="Nachricht schreiben …" maxlength="200" required autocomplete="off"><button class="primary">Senden</button></form><small>Nur während der Partie sichtbar</small>';
  document.body.append(drawer);
  const input = drawer.querySelector("input"),
    log = drawer.querySelector("#messages");
  let seen = 0,
    key = "",
    latest = 0;
  function close() {
    drawer.hidden = true;
    input.blur();
  }
  drawer.querySelector("button").onclick = close;
  drawer.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const msg = input.value;
    if (msg.trim() && (await send(msg)) && input.value === msg)
      input.value = "";
  };
  for (const text of [
    "Viel Glück!",
    "Starker Zug!",
    "Danke!",
    "Gut gespielt!",
    "👍",
    "🤝",
  ]) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => send(text);
    drawer.querySelector("#quick").append(b);
  }
  function update(g, user) {
    if (!g || g.result) {
      close();
      key = "";
      return;
    }
    if (key !== g.id) {
      key = g.id;
      seen = latest = 0;
      log.replaceChildren();
      input.value = "";
    }
    const messages = g.chat || [];
    const button = document.querySelector("#chat");
    const label = () => {
      if (button)
        button.classList.toggle(
          "unread",
          messages.some((m) => m.seq > seen && m.sender !== user),
        );
    };
    if (button)
      button.onclick = () => {
        drawer.hidden = false;
        seen = latest;
        label();
        log.scrollTop = log.scrollHeight;
      };
    if (messages.at(-1)?.seq > latest) {
      latest = messages.at(-1).seq;
      log.replaceChildren();
      for (const m of messages) {
        const line = document.createElement("div");
        line.className = m.sender === user ? "own" : "other";
        line.textContent = m.body;
        log.append(line);
      }
      if (!drawer.hidden) {
        seen = latest;
        log.scrollTop = log.scrollHeight;
      }
    }
    label();
  }
  return { update, close };
}
