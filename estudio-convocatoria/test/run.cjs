#!/usr/bin/env node
// Prueba completa de la app «Entender» antes de entregarla.
//   node estudio-convocatoria/test/run.cjs            → todo (contenido, rendimiento, todos los botones, flujos)
//   node estudio-convocatoria/test/run.cjs --rapido   → sin recorrer todos los temas en el crawler
// Escribe el reporte en estudio-convocatoria/test/report/REPORTE.md y termina con código 1 si algo falla.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { OUT, URL, buildPage, newPage, settle, longtasks } = require("./lib.cjs");

const quick = process.argv.includes("--rapido");
const lines = [];
const log = (s) => { console.log(s); lines.push(s); };

async function perf(browser) {
  const { ctx, page, problems } = await newPage(browser);
  const t0 = Date.now();
  await page.goto(URL + "#hoy");
  await settle(page);
  const load = Date.now() - t0;
  const loadTasks = await longtasks(page);
  const routes = ["hoy", "temario", "pareo", "completo", "simulacro", "panico", "subir", "tutor", "pasado", "examen", "t-capas", "t-organelos", "t-comparacion", "guia-capas", "pasado-capas"];
  const times = [];
  for (const r of routes) {
    const ms = await page.evaluate((r) => new Promise((res) => { const t = performance.now(); location.hash = r; requestAnimationFrame(() => requestAnimationFrame(() => res(Math.round(performance.now() - t)))); }), r);
    times.push([r, ms, Math.max(0, ...(await longtasks(page)))]);
  }
  const shots = [];
  for (const [vp, scheme, tag] of [[{ width: 1366, height: 1024 }, "dark", "ipad"], [{ width: 390, height: 844 }, "light", "celular"]]) {
    const p2 = await newPage(browser, { vp, scheme });
    for (const r of ["hoy", "t-capas", "guia-capas", "simulacro", "tutor", "pasado", "examen"]) {
      await p2.page.goto(URL + "#" + r); await settle(p2.page); await p2.page.waitForTimeout(150);
      const f = `shots/${tag}-${r}.png`;
      await p2.page.screenshot({ path: path.join(OUT, f) });
      shots.push(f);
    }
    problems.push(...p2.problems);
    await p2.ctx.close();
  }
  await ctx.close();
  return { load, loadTasks, times, shots, problems };
}

(async () => {
  const t0 = Date.now();
  buildPage();
  const browser = await chromium.launch();
  log("# Prueba de la app «Entender»");
  log(`Fecha: ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC · modo: ${quick ? "rápido" : "completo"}`);
  log("");

  log("## 1. Contenido");
  const st = await require("./static.cjs").run(browser);
  st.forEach((r) => log(`- ${r.ok ? "✅" : "❌"} ${r.msg}`));
  log("");

  log("## 2. Rendimiento (que no se trabe)");
  const pf = await perf(browser);
  const slowLoad = pf.load > 3000;
  log(`- ${slowLoad ? "⚠️" : "✅"} Carga inicial: ${pf.load} ms${pf.loadTasks.length ? ` (tarea más larga ${Math.max(...pf.loadTasks)} ms)` : ""}`);
  const slow = pf.times.filter(([, ms, lt]) => ms > 200 || lt > 200);
  log(`- ${slow.length ? "⚠️" : "✅"} Abrir cada pantalla: ${pf.times.map(([r, ms]) => `${r} ${ms} ms`).join(" · ")}`);
  pf.problems.forEach((p) => log(`- ❌ ${p}`));
  log("");

  log("## 3. Todos los botones");
  const crawl = [];
  crawl.push(await require("./crawl.cjs").run(browser, { vp: { width: 1366, height: 1024 }, scheme: "dark", label: "iPad, modo oscuro", allTopics: !quick }, log));
  crawl.push(await require("./crawl.cjs").run(browser, { vp: { width: 390, height: 844 }, scheme: "light", label: "celular, modo claro", allTopics: false }, log));
  const allFails = crawl.flatMap((c) => c.stats.flatMap((s) => s.fails.map((f) => ({ ...f, route: s.route, dev: c.label }))));
  const cErr = allFails.filter((f) => f.level === "error");
  const cWarn = allFails.filter((f) => f.level === "aviso");
  const clicks = crawl.reduce((n, c) => n + c.stats.reduce((m, s) => m + s.clicks, 0), 0);
  log(`- ${cErr.length ? "❌" : "✅"} ${clicks} toques en ${crawl.reduce((n, c) => n + c.stats.length, 0)} pantallas: ${cErr.length} errores, ${cWarn.length} avisos`);
  const group = (arr) => { const m = new Map(); arr.forEach((f) => { const k = `${f.msg} — «${f.where}»`; m.set(k, [...(m.get(k) || []), `${f.route} (${f.dev})`]); }); return [...m.entries()]; };
  group(cErr).forEach(([k, w]) => log(`  - ❌ ${k} · en ${[...new Set(w)].slice(0, 4).join(", ")}`));
  group(cWarn).slice(0, 25).forEach(([k, w]) => log(`  - ⚠️ ${k} · en ${[...new Set(w)].slice(0, 3).join(", ")}`));
  log("");

  log("## 4. Flujos completos (iPad y celular)");
  const fl = await require("./flows.cjs").run(browser, log);
  log("");

  await browser.close();
  const failed = st.filter((r) => !r.ok).length + pf.problems.length + cErr.length + fl.filter((r) => !r.ok).length;
  log("## Resultado");
  log(failed ? `❌ ${failed} problemas: NO entregar todavía.` : `✅ Todo pasó (${fl.length} flujos, ${clicks} toques). Lista para entregar.`);
  log(`Tiempo total: ${Math.round((Date.now() - t0) / 1000)} s · capturas en test/report/shots/`);
  fs.writeFileSync(path.join(OUT, "REPORTE.md"), lines.join("\n") + "\n");
  fs.writeFileSync(path.join(OUT, "reporte.json"), JSON.stringify({ static: st, perf: pf, crawl: crawl.map((c) => ({ ...c, stats: c.stats.map((s) => ({ ...s, navs: [...s.navs] })) })), flows: fl }, null, 1));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
