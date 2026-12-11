// Signature Demo prototype behaviour (PORT-49). Clickable reference only: the app uses
// signature_pad 5.1 + StrokeHistory + ExportService (System Design §7). Nothing is stored or sent.

// ---- Theme (app key: signuture-demo:theme; allow-list per SEC-10) ----
const root = document.documentElement;
const toggle = document.querySelector(".theme-toggle");
const syncToggle = () => toggle?.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
syncToggle();
toggle?.addEventListener("click", () => {
  const t = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = t; root.style.colorScheme = t;
  try { localStorage.setItem("signuture-demo:theme", t); } catch {}
  syncToggle();
});

// ---- Toasts ----
const toasts = document.querySelector(".toasts");
export function toast(msg, kind = "ok") {
  const el = document.createElement("div");
  el.className = "toast" + (kind === "error" ? " toast--error" : "");
  el.setAttribute("role", kind === "error" ? "alert" : "status");
  const p = document.createElement("p"); p.textContent = msg; el.append(p);
  const x = document.createElement("button");
  x.className = "icon-btn"; x.type = "button"; x.setAttribute("aria-label", "Dismiss");
  x.innerHTML = '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  x.onclick = () => el.remove(); el.append(x);
  toasts.append(el);
  if (kind !== "error") setTimeout(() => el.remove(), 4000);
}

// ---- Signature pad (draw + type) ----
const WIDTH = { thin: 1.5, medium: 2.5, thick: 4.5 };
export function createPad(scope, onChange = () => {}) {
  const pad = scope.querySelector(".pad"), canvas = pad.querySelector("canvas"), ctx = canvas.getContext("2d");
  const typed = pad.querySelector(".pad-typed");
  const state = { strokes: [], redo: [], mode: "draw", name: "", font: "f-flowing" };
  const opt = (n) => scope.querySelector(`input[name="${n}"]:checked`)?.value;
  const color = () => getComputedStyle(root).getPropertyValue(`--color-ink-${opt("pen-color") || "black"}`).trim();

  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); redraw();
  }
  function redraw() {
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height); ctx.lineCap = ctx.lineJoin = "round";
    for (const s of state.strokes) {
      if (s.clear) continue;
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.beginPath();
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r.width, y * r.height) : ctx.moveTo(x * r.width, y * r.height)));
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] * r.width + 0.1, s.pts[0][1] * r.height);
      ctx.stroke();
    }
  }
  // A "clear" is an entry in the history, so Undo after Clear restores the drawing.
  const visible = () => { const i = state.strokes.findLastIndex((s) => s.clear); return state.strokes.slice(i + 1); };
  const isEmpty = () => (state.mode === "draw" ? visible().length === 0 : state.name.trim() === "");
  function render() {
    if (state.mode === "draw") {
      const r = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      const saved = state.strokes; state.strokes = visible(); redraw(); state.strokes = saved;
    }
    typed.hidden = state.mode !== "type";
    typed.className = `pad-typed ${state.font}`; typed.textContent = state.name; typed.style.color = color();
    canvas.hidden = state.mode !== "draw";
    pad.classList.toggle("is-empty", isEmpty());
    pad.querySelector(".pad-hint").textContent = state.mode === "draw" ? "Sign here" : "Type your name to see it here";
    scope.querySelector('[data-act="undo"]').disabled = state.mode !== "draw" || state.strokes.length === 0;
    scope.querySelector('[data-act="redo"]').disabled = state.mode !== "draw" || state.redo.length === 0;
    scope.querySelector('[data-act="clear"]').disabled = isEmpty();
    onChange(isEmpty(), state);
  }
  let cur = null;
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const r = canvas.getBoundingClientRect();
    cur = { color: color(), width: WIDTH[opt("pen-width") || "medium"], pts: [[(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]] };
    state.strokes.push(cur); state.redo = []; render();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!cur) return; const r = canvas.getBoundingClientRect();
    cur.pts.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]); render();
  });
  const end = () => { cur = null; render(); };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
  const act = {
    undo: () => { if (state.strokes.length) state.redo.push(state.strokes.pop()); },
    redo: () => { if (state.redo.length) state.strokes.push(state.redo.pop()); },
    clear: () => { if (state.mode === "type") { state.name = ""; scope.querySelector("#typed-name").value = ""; } else { state.strokes.push({ clear: true }); state.redo = []; } },
  };
  scope.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => { act[b.dataset.act](); render(); }));
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input[type=text], input[type=date]") || !(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { e.preventDefault(); act.undo(); render(); }
    if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); act.redo(); render(); }
  });
  scope.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", () => {
    state.mode = r.value;
    scope.querySelector(".type-panel").hidden = state.mode !== "type";
    scope.querySelector(".width-field").hidden = state.mode !== "draw";
    render();
  }));
  scope.querySelector("#typed-name")?.addEventListener("input", (e) => {
    state.name = e.target.value;
    scope.querySelectorAll(".font-card .sample").forEach((s) => (s.textContent = state.name || "Your name"));
    render();
  });
  scope.querySelectorAll('input[name="script-font"]').forEach((r) => r.addEventListener("change", () => { state.font = r.value; render(); }));
  scope.querySelectorAll('input[name="pen-color"]').forEach((r) => r.addEventListener("change", render));
  new ResizeObserver(resize).observe(canvas);
  render();
  return {
    isEmpty, state, setName(n) { state.name = n; const i = scope.querySelector("#typed-name"); if (i) { i.value = n; i.dispatchEvent(new Event("input")); } },
    // PNG of the signature only (trimmed bottom-left is the app's job; the prototype draws the full pad).
    toDataURL(type = "image/png") {
      if (state.mode === "draw") {
        if (type === "image/png") return canvas.toDataURL(type);
        const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0); return c.toDataURL(type, 0.92);
      }
      const c = document.createElement("canvas"); const w = 1200, h = 360; c.width = w; c.height = h;
      const x = c.getContext("2d"); if (type !== "image/png") { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }
      x.fillStyle = color(); x.font = `${getComputedStyle(typed).fontWeight} 150px ${getComputedStyle(typed).fontFamily}`; x.textBaseline = "alphabetic"; x.fillText(state.name, 40, 260, w - 80);
      return c.toDataURL(type, 0.92);
    },
  };
}

export function download(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); }
