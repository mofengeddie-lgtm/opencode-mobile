// Herramientas compartidas de la prueba de la app «Entender»: página de prueba, simuladores de capacidades y comprobaciones.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const APP = path.join(ROOT, "app-entender.html");
const OUT = path.join(__dirname, "report");
const PAGE = path.join(OUT, "page.html");
const URL = "file://" + PAGE;
const ALL_CAPS = ["sample", "tts", "dictation", "mcp", "user", "db"];

// La app se publica sin <html>/<head>; el servicio la envuelve. Aquí se envuelve igual.
function buildPage() {
  fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });
  const head = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>';
  fs.writeFileSync(PAGE, head + fs.readFileSync(APP, "utf8") + "</body></html>");
}

// Se ejecuta DENTRO de la página: imita claude.use(...) sin gastar uso real de Claude.
function mocks(o) {
  const M = (window.__mock = { calls: { sample: [], json: [], tts: [], mcp: [], db: [] } });
  window.__longtasks = [];
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__longtasks.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true }); } catch (e) { /* sin soporte */ }
  if (!o.caps) return;
  const lastOf = (input) => (Array.isArray(input) ? input[input.length - 1].content : String(input));
  const sample = (input, opts = {}) => new Promise((resolve, reject) => {
    const last = lastOf(input);
    M.calls.sample.push({ model: opts.model || null, tier: opts.modelTier || null, size: Array.isArray(input) ? input.reduce((n, t) => n + t.content.length, 0) : last.length, last });
    if (last.includes("[FALLA]")) return setTimeout(() => reject({ code: "rate_limited", message: "simulado" }), 40);
    const text = /MENSAJE DEL ESTUDIANTE:\n(La|El|Los|Las) /.test(last) ? "Bien: dijiste lo principal. Te faltó un detalle.\n[CASI]" : "Respuesta simulada del tutor <b>sin HTML</b>.";
    let i = 0;
    const step = last.includes("detener") ? 3 : 30; // respuesta lenta para poder probar el botón de detener
    const tick = setInterval(() => {
      if (opts.signal && opts.signal.aborted) { clearInterval(tick); return reject({ code: "cancelled", text: text.slice(0, i) }); }
      i = Math.min(text.length, i + step);
      if (opts.onText) opts.onText({ text: text.slice(0, i), delta: "" });
      if (i >= text.length) { clearInterval(tick); resolve({ text, truncated: false, modelApplied: opts.model, modelTierApplied: "default" }); }
    }, 15);
  });
  sample.json = async (prompt, opts = {}) => {
    M.calls.json.push({ model: opts.model || null, tier: opts.modelTier || null });
    await new Promise((r) => setTimeout(r, 60));
    if (/TAREA: el estudiante pidió un diagrama/.test(prompt)) {
      return { title: "Capas de la Tierra", kind: "proceso", nodes: [{ label: "Corteza <img src=x onerror=window.__xss=1>", detail: "Capa delgada y sólida." }, { label: "Manto", detail: "La más grande; fluye lento." }, { label: "Núcleo", detail: "Hierro y níquel." }] };
    }
    if (/Califica la respuesta de un estudiante/.test(prompt)) {
      return { score: 1.5, ok: ["Dijiste la semejanza <img src=x onerror=window.__xss=1>"], missing: ["La diferencia completa"], tip: "Usa «while» para la diferencia." };
    }
    if (/Escribe 10 preguntas NUEVAS/.test(prompt)) {
      return Array.from({ length: 10 }, (_, k) => ({ mod: k < 5 ? "geo" : "cell", q: k === 0 ? "Which <img src=x onerror=window.__xss=1> layer flows?" : `Style question ${k}?`, help: "¿Pregunta?", opts: ["A", "B", "C"], ans: 1, why: ["Porque sí.", "Because."] }));
    }
    const p = (s) => [s, s + " (en)"];
    return { es: "Tema de prueba <img src=x onerror=window.__xss=1>", en: "Test topic", map: { easy: p("Fácil"), hard: p("Difícil"), exam: p("Examen") },
      sum: [p("Idea uno sobre fotosíntesis."), p("Idea dos sobre clorofila."), p("Idea tres sobre glucosa.")], beats: [p("Paso uno."), p("Paso dos."), p("Paso tres.")], life: p("Ejemplo de la vida."),
      items: [["¿Pregunta uno?", "Question one?", "Respuesta uno.", "Answer one."], ["¿Pregunta dos?", "Question two?", "Respuesta dos.", "Answer two."], ["¿Pregunta tres?", "Question three?", "Respuesta tres.", "Answer three."]] };
  };
  sample.limits = async () => ({ maxPromptBytes: 262144, images: { maxPerCall: 5, maxInputBytes: 5e6, mediaTypes: ["image/png", "image/jpeg"] } });
  let onLine = null;
  const tts = {
    speak: (lines) => { M.calls.tts.push(lines); const arr = Array.isArray(lines) ? lines : [{ text: String(lines) }]; arr.slice(0, 2).forEach((l, i) => setTimeout(() => onLine && onLine({ id: l.id, line: i }), 20 * (i + 1))); return new Promise((r) => setTimeout(r, 150)); },
    stop: async () => {}, onLine(f) { onLine = f; }, onState() {}, onPosition() {}, setRate() {}, pause() {}, resume() {}, add: async () => {},
  };
  let dS = null, dP = null, dF = null, active = false;
  const dictation = {
    start: async () => { active = true; if (dS) dS({ state: "listening" }); setTimeout(() => { if (dP) dP({ text: "hola" }); if (dF) dF({ text: " hola tutor" }); active = false; if (dS) dS({ state: "idle", reason: "stopped" }); }, 80); },
    stop: async () => { active = false; }, active: () => active, onState(f) { dS = f; }, onPartial(f) { dP = f; }, onFinal(f) { dF = f; },
  };
  const mcp = {
    listTools: async () => ({ servers: [{ server: "Google Calendar", authStatus: "unknown", tools: [{ name: "create_event", description: "" }] }] }),
    callTool: async (server, tool, input) => { M.calls.mcp.push(input); if (o.mcpFailAt && M.calls.mcp.length === o.mcpFailAt) throw { code: "server_unavailable", retryable: true, message: "simulado" }; return { content: [], payload: {} }; },
  };
  const user = { name: async () => "Alex Prueba", id: async () => "u-prueba", me: async () => ({ id: "u-prueba", name: "Alex Prueba" }), isOwner: async () => true };
  const store = {};
  const db = { doc: (p) => ({ get: async () => ({ exists: !!store[p], data: () => store[p] }), set: async (d) => { M.calls.db.push(p); store[p] = d; } }) };
  const caps = { sample, tts, dictation, mcp, user, db };
  window.claude = { use: async (n) => (o.caps.includes(n) ? caps[n] : null) };
}

const IGNORE = [/Failed to load resource/i, /fonts\.(googleapis|gstatic)\.com/i, /ERR_(NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|CONNECTION|TUNNEL)/i];

async function newPage(browser, { vp = { width: 1366, height: 1024 }, scheme = "light", caps = ALL_CAPS, mcpFailAt = 0, clock = null } = {}) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme });
  const page = await ctx.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push("Error JS: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !IGNORE.some((r) => r.test(m.text()))) problems.push("Consola: " + m.text().slice(0, 200)); });
  page.on("dialog", (d) => { problems.push("Diálogo inesperado: " + d.message()); d.dismiss().catch(() => {}); });
  page.on("filechooser", () => { /* se cancela: no hay archivo */ });
  if (clock) await page.clock.install({ time: clock });
  await page.addInitScript(mocks, { caps, mcpFailAt });
  return { ctx, page, problems };
}

// Espera a que la pantalla termine de dibujarse y a que acaben las animaciones (por ejemplo, el menú lateral que se cierra).
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => {
  const anims = (document.getAnimations ? document.getAnimations() : []).filter((a) => a.playState === "running" && !(a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity));
  // …y a que termine el desplazamiento suave (scrollY quieto 3 cuadros seguidos, máx. 700 ms).
  const still = () => new Promise((ok) => { let last = -1, same = 0; const t0 = performance.now(); const f = () => { same = scrollY === last ? same + 1 : 0; last = scrollY; if (same >= 3 || performance.now() - t0 > 700) ok(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  Promise.race([Promise.all(anims.map((a) => a.finished.catch(() => {}))), new Promise((x) => setTimeout(x, 500))]).then(still).then(() => setTimeout(r, 25));
}))));
async function go(page, hash) {
  await page.evaluate((h) => { if (location.hash === "#" + h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h; }, hash);
  await settle(page);
}
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const longtasks = (page) => page.evaluate(() => (window.__longtasks || []).splice(0));

module.exports = { ROOT, APP, OUT, URL, ALL_CAPS, buildPage, newPage, settle, go, overflow, longtasks };
