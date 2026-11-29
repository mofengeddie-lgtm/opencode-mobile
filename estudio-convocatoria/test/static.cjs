// Comprobaciones del contenido: temario, banco de preguntas, examen pasado y dibujos. No dependen de clics.
const { newPage, URL, settle } = require("./lib.cjs");

async function run(browser) {
  const { ctx, page, problems } = await newPage(browser);
  await page.goto(URL + "#hoy");
  await settle(page);
  const res = await page.evaluate(() => {
    const out = [];
    const bad = (m) => out.push({ ok: false, msg: m });
    const good = (m) => out.push({ ok: true, msg: m });
    const pair = (p) => Array.isArray(p) && p.length >= 2 && typeof p[0] === "string" && p[0].trim() && typeof p[1] === "string" && p[1].trim();
    const T = CONTENT.topics;
    const ids = new Set();
    let dupT = 0;
    T.forEach((t) => { if (ids.has(t.id)) dupT++; ids.add(t.id); });
    dupT ? bad(`${dupT} temas con id repetido`) : good(`${T.length} temas con id único`);
    const itemIds = new Set();
    let dupI = 0, nItems = 0;
    const issues = [];
    T.forEach((t) => {
      if (!t.es || !t.en) issues.push(`${t.id}: sin título es/en`);
      ["easy", "hard", "exam"].forEach((k) => { if (!t.map || !pair(t.map[k])) issues.push(`${t.id}: map.${k} incompleto`); });
      if (!Array.isArray(t.sum) || t.sum.length < 3 || !t.sum.every(pair)) issues.push(`${t.id}: resumen incompleto`);
      if (!Array.isArray(t.beats) || t.beats.length < 3 || !t.beats.every(pair)) issues.push(`${t.id}: explicación paso a paso incompleta`);
      if (!pair(t.life)) issues.push(`${t.id}: ejemplo de la vida incompleto`);
      if (!Array.isArray(t.items) || t.items.length < 2) issues.push(`${t.id}: menos de 2 preguntas`);
      (t.items || []).forEach((i) => {
        nItems++;
        if (itemIds.has(i[0])) dupI++;
        itemIds.add(i[0]);
        if (![1, 2, 3, 4].every((k) => typeof i[k] === "string" && i[k].trim())) issues.push(`${i[0]}: pregunta o respuesta vacía`);
      });
      (t.figs || (t.svg ? [[t.svg]] : [])).forEach((f) => { if (!document.getElementById("svg-" + f[0])) issues.push(`${t.id}: falta el dibujo ${f[0]}`); });
      if (typeof t.hot === "string" && !(CONTENT.hot || {})[t.hot]) issues.push(`${t.id}: hot «${t.hot}» no existe`);
      if (t.table && (!Array.isArray(t.table.head) || !t.table.rows.every((r) => r.length === t.table.head.length))) issues.push(`${t.id}: tabla con filas de largo distinto`);
      if (t.timeline && !t.timeline.every((e) => e.length === 4 && e.every((x) => typeof x === "string" && x))) issues.push(`${t.id}: línea de tiempo incompleta`);
    });
    dupI ? bad(`${dupI} preguntas con id repetido`) : good(`${nItems} preguntas del temario con id único`);
    issues.length ? issues.forEach(bad) : good("Cada tema tiene mapa, resumen, pasos, ejemplo, preguntas y sus dibujos");
    const planBad = Object.entries(CONTENT.plan).flatMap(([d, list]) => list.filter((id) => !ids.has(id)).map((id) => `${d}: ${id}`));
    planBad.length ? bad("El plan usa temas que no existen: " + planBad.join(", ")) : good(`Plan de ${Object.keys(CONTENT.plan).length} días: todos los temas existen`);
    const bank = MCQ.concat(CONTENT.mcq || []);
    const mcqBad = bank.filter((q) => !q.q || !Array.isArray(q.opts) || q.opts.length < 2 || q.opts.length > 4 || !(q.ans >= 0 && q.ans < q.opts.length) || !Array.isArray(q.why) || !["geo", "cell"].includes(q.mod));
    mcqBad.length ? bad(`${mcqBad.length} preguntas del simulacro mal armadas`) : good(`${bank.length} preguntas de simulacro bien armadas (respuesta dentro de las opciones)`);
    const pIds = new Set(PAST.map((x) => x.id));
    pIds.size === PAST.length ? good(`${PAST.length} preguntas del examen pasado con id único`) : bad(`Examen pasado: ${PAST.length - pIds.size} ids repetidos`);
    const pBad = PAST.filter((x) => !x.q || !["good", "bad", "partial"].includes(x.status) || !["geo", "cell"].includes(x.exam));
    pBad.length ? bad(`${pBad.length} preguntas del examen pasado incompletas`) : good("Examen pasado: cada pregunta tiene texto, estado y materia");
    const dupDom = {};
    document.querySelectorAll("[id]").forEach((e) => { dupDom[e.id] = (dupDom[e.id] || 0) + 1; });
    const dd = Object.entries(dupDom).filter(([, n]) => n > 1).map(([k]) => k);
    dd.length ? bad("Ids repetidos en la pantalla de inicio: " + dd.join(", ")) : good("Sin ids repetidos en la pantalla de inicio");
    return out;
  });
  problems.forEach((p) => res.push({ ok: false, msg: p }));
  await ctx.close();
  return res;
}
module.exports = { run };
