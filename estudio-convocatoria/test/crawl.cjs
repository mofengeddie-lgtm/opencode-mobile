// Toca TODOS los botones, enlaces, pestañas y partes tocables de cada pantalla.
// Por cada toque revisa: errores de JavaScript, diálogos inesperados, enlaces rotos, contenido que se sale
// de la pantalla, tareas largas (trabas) y que el botón se pueda tocar (que nada lo tape).
const { newPage, URL, settle, go, overflow, longtasks } = require("./lib.cjs");

const SEL = 'button:not([disabled]), a[href], summary, [role="button"], [role="tab"], select, input[type="checkbox"], input[type="time"]';
const SLOW_TASK = 150; // ms: una tarea de JavaScript más larga se siente como traba

async function collect(page) {
  return page.evaluate((SEL) => {
    const all = [...document.querySelectorAll(SEL)];
    return all.map((el, idx) => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      // checkVisibility() también descarta lo que está dentro de un <details> cerrado (content-visibility: hidden).
      const shown = el.checkVisibility ? el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) : st.visibility !== "hidden" && st.display !== "none";
      const onScreenX = r.right > 1 && r.left < innerWidth - 1; // el menú lateral cerrado del celular queda fuera de la pantalla
      const visible = r.width > 0 && r.height > 0 && shown && onScreenX && !el.closest("[hidden], template");
      const href = el.getAttribute("href") || "";
      const ds = Object.entries(el.dataset || {}).map(([k, v]) => `${k}=${v}`).join(",");
      const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 48);
      const sig = `${el.tagName}|${el.id}|${ds}|${href}|${text}|${el.closest("#side") ? "side" : el.closest(".composer") ? "comp" : "main"}`;
      const named = !!(text || el.getAttribute("title") || (el.labels && el.labels.length) || el.getAttribute("aria-labelledby"));
      return { idx, sig, visible, href, text, tag: el.tagName, named, external: /^https?:/.test(href) };
    });
  }, SEL);
}

function validHash(h, topics) {
  if (!h.startsWith("#")) return true;
  const x = h.slice(1);
  const plain = ["hoy", "sesion", "simulacro", "panico", "subir", "tutor", "pasado", "examen", "temario", "pareo", "completo", "plan", "taller", "descifra", "palabras", "profe", "relampago"];
  if (plain.includes(x)) return true;
  if (x.startsWith("escribir-")) return /^escribir-[gc]-[sl]\d+$/.test(x);
  if (x.startsWith("profe-")) return ["capas", "geomorfologia", "suelo", "rocas", "teoria", "organelos", "reproduccion", "microbios"].includes(x.slice(6));
  for (const pre of ["t-", "guia-", "pasado-", "quiz-"]) if (x.startsWith(pre)) return topics.includes(x.slice(pre.length));
  return x === "";
}

async function crawlRoute(page, route, opts, topics, log) {
  const done = new Set();
  const stat = { route, clicks: 0, fails: [], navs: new Set(), t0: Date.now() };
  const entry = async () => {
    if (opts.setup) await opts.setup(page); else await go(page, route);
    await page.keyboard.press("Escape").catch(() => {});
  };
  await entry();
  for (let guard = 0; guard < (opts.max || 140); guard++) {
    const here = await page.evaluate(() => location.hash);
    if (opts.setup && here !== "#" + route) { await entry(); if ((await page.evaluate(() => location.hash)) !== "#" + route) break; }
    const list = await collect(page);
    const next = list.find((x) => x.visible && !done.has(x.sig));
    if (!next) break;
    done.add(next.sig);
    if (!next.named) stat.fails.push({ level: "aviso", msg: `Botón sin nombre accesible (${next.tag})`, where: next.sig });
    if (next.external) continue;
    if (next.href && next.href.startsWith("#") && !validHash(next.href, topics)) stat.fails.push({ level: "error", msg: `Enlace roto ${next.href}`, where: next.text });
    const handle = (await page.$$(SEL))[next.idx];
    if (!handle) continue;
    await longtasks(page);
    stat.clicks++;
    try {
      if (next.tag === "SELECT") {
        const vals = await handle.evaluate((s) => [...s.options].map((o) => o.value).filter((v) => v !== s.value));
        if (vals.length) await handle.selectOption(vals[0], { timeout: 1500 });
      } else if (next.tag === "INPUT" && (await handle.getAttribute("type")) === "time") {
        await handle.fill("17:30", { timeout: 1500 });
      } else {
        await handle.click({ timeout: 900 });
      }
    } catch (e) {
      // ¿Lo tapa algo (por ejemplo la barra de escribir)? Se intenta centrarlo en pantalla.
      try { await handle.evaluate((el) => el.scrollIntoView({ block: "center" })); await handle.click({ timeout: 900 }); stat.fails.push({ level: "aviso", msg: "Botón tapado hasta centrarlo en pantalla", where: next.text }); }
      catch (e2) {
        const top = await handle.evaluate((el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t ? (t === el || el.contains(t) ? "(nada encima)" : `${t.tagName.toLowerCase()}${t.id ? "#" + t.id : ""}.${String(t.className).split(" ")[0]}`) : `fuera de pantalla (${Math.round(r.y)}px)`; }).catch(() => "?");
        stat.fails.push({ level: "error", msg: `No se pudo tocar (encima: ${top})`, where: next.text });
        if (process.env.DEPURAR && !stat.dumped) { stat.dumped = true; console.log("ESTADO", JSON.stringify(await page.evaluate(() => ({ hash: location.hash, sy: scrollY, sideTop: document.querySelector("#side").scrollTop, body: document.body.className, bodyStyle: document.body.getAttribute("style"), html: document.documentElement.getAttribute("style") })))); console.log("PREVIOS", [...done].slice(-6).join(" ## ")); }
      }
    }
    await settle(page);
    const lt = (await longtasks(page)).filter((d) => d >= SLOW_TASK);
    if (lt.length) stat.fails.push({ level: "aviso", msg: `Traba de ${Math.max(...lt)} ms`, where: next.text });
    const of = await overflow(page);
    if (of > 2) stat.fails.push({ level: "error", msg: `La pantalla se sale ${of}px hacia el lado`, where: next.text });
    const hash = await page.evaluate(() => location.hash);
    if (hash !== "#" + route) { stat.navs.add(hash); await entry(); continue; }
    // Cierra lo que deja la pantalla trabada (audio, imagen grande, menú) antes del siguiente toque.
    await page.evaluate(() => { const o = document.querySelector(".audio-only button"); if (o) o.click(); const p = document.querySelector("#imgpanel.full #zoom"); if (p) p.click(); document.body.style.overflow = ""; });
  }
  stat.ms = Date.now() - stat.t0;
  log(`  ${route.padEnd(22)} ${String(stat.clicks).padStart(3)} toques · ${(stat.ms / 1000).toFixed(1)} s · ${stat.fails.filter((f) => f.level === "error").length} errores · ${stat.fails.filter((f) => f.level === "aviso").length} avisos`);
  return stat;
}

async function run(browser, { vp, scheme, label, allTopics }, log) {
  const { ctx, page, problems } = await newPage(browser, { vp, scheme, mcpFailAt: 0 });
  await page.goto(URL + "#hoy");
  await settle(page);
  const topics = await page.evaluate(() => CONTENT.topics.map((t) => t.id));
  const routes = [
    ["hoy"], ["plan"], ["quiz-capas", { max: 60 }], ["quiz-organelos", { max: 60 }], ["taller"], ["descifra", { max: 40 }], ["escribir-c-l3", { max: 60 }], ["escribir-g-s1", { max: 60 }], ["palabras", { max: 40 }], ["profe"], ["profe-capas", { max: 60 }], ["profe-microbios", { max: 60 }], ["relampago", { max: 40 }], ["temario"], ["pareo"], ["completo", { max: 90 }], ["simulacro", { max: 90 }], ["panico"], ["subir"], ["tutor"], ["pasado"], ["pasado-capas"], ["examen"],
    ["sesion", { setup: async (p) => { await go(p, "hoy"); await p.click("#hero-start"); await settle(p); const r = await p.$("#ready"); if (r) { await r.click(); await settle(p); } }, max: 60 }],
    ...["capas", "organelos", "teoria", "comparacion"].map((id) => [`guia-${id}`, { max: 60 }]),
    ...(allTopics ? topics : ["capas", "organelos", "teoria", "comparacion", "suelo"]).map((id) => [`t-${id}`]),
  ];
  log(`Botones · ${label}`);
  const stats = [];
  const only = process.env.SOLO ? process.env.SOLO.split(",") : null;
  const errBefore = problems.length;
  for (const [route, opts] of routes) {
    if (only && !only.includes(route)) continue;
    const n0 = problems.length;
    stats.push(await crawlRoute(page, route, opts || {}, topics, log));
    if (problems.length > n0) stats[stats.length - 1].fails.push(...problems.slice(n0).map((m) => ({ level: "error", msg: m, where: route })));
  }
  await ctx.close();
  return { label, stats, jsErrors: problems.length - errBefore };
}
module.exports = { run };
