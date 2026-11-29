// Flujos completos con comprobaciones: cada uno pasa (✅) o falla (❌) con el motivo.
const { newPage, URL, settle, go, overflow } = require("./lib.cjs");

class Fail extends Error {}
const expect = (cond, msg) => { if (!cond) throw new Fail(msg); };
const text = (page, sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, " ").trim());
const has = async (page, sel) => !!(await page.$(sel));
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("entender7:v1") || "{}"));
const tap = async (page, sel) => { await page.click(sel, { timeout: 3000 }); await settle(page); };
const send = async (page, msg, wait = 500) => { await page.fill("#ask", msg); await page.keyboard.press("Enter"); await page.waitForTimeout(wait); await settle(page); };
const lastTu = (page, scope = "#thread") => page.$eval(`${scope} .msg.tu:last-child`, (e) => e.innerText.replace(/\s+/g, " ").trim());

const FLOWS = [
  ["Inicio: saludo con el nombre, anillo de avance y nota estimada", async (p) => {
    await go(p, "hoy");
    expect((await text(p, "#hello")).startsWith("Hola, Alex"), "el saludo no usa el nombre");
    expect(await has(p, "#ring-n"), "falta el anillo de avance");
    expect(/\d+\s*\/ 100/.test(await text(p, "#ready-h")), "falta la nota estimada");
    expect((await p.$$("#ready-h ~ div .pill, section[aria-labelledby=ready-h] .pill")).length >= 1, "la nota estimada no sugiere temas");
  }],
  ["Sesión: intro, atajos 1/2/Enter, reto cada 6 y punto ciego", async (p) => {
    await go(p, "hoy");
    await tap(p, "#hero-start");
    expect((await p.evaluate(() => location.hash)) === "#sesion", "no abrió la sesión");
    let reto = false, blind = false;
    for (let k = 0; k < 9; k++) {
      if (await has(p, "#ready")) await p.keyboard.press("Enter"), await settle(p);
      if (await has(p, "#inter-skip")) { reto = true; await p.keyboard.press("1"); await settle(p); await p.keyboard.press("Enter"); await settle(p); continue; }
      if (!(await has(p, "#yes"))) break;
      await p.waitForTimeout(1250);
      if (!blind) { await p.keyboard.press("2"); await settle(p); if (await has(p, "#wrong")) { await tap(p, "#wrong"); blind = true; } await p.keyboard.press("Enter"); await settle(p); continue; }
      await p.keyboard.press(k % 2 ? "2" : "1"); await settle(p);
      await p.keyboard.press("Enter"); await settle(p);
    }
    expect(reto, "no apareció el reto de formato a las 6 preguntas");
    expect(Object.keys((await store(p)).blind || {}).length >= 1, "no guardó el punto ciego");
    await go(p, "hoy");
    expect(await has(p, "#blind-go"), "la tarjeta de puntos ciegos no aparece en Hoy");
  }],
  ["Tema: imagen tocable (todos los tipos), explicación al tocar, ver grande y cómo estudiar", async (p) => {
    for (const id of ["capas", "teoria", "comparacion"]) {
      await go(p, "t-" + id);
      const types = await p.$$eval("[data-type]", (e) => e.map((x) => x.dataset.type));
      for (const ty of types) { await tap(p, `[data-type="${ty}"]`); expect((await p.$$eval("#imgbody *", (e) => e.length)) > 0, `${id}: la imagen «${ty}» sale vacía`); }
    }
    await go(p, "t-organelos");
    await tap(p, '[data-type="diagrama"]');
    await tap(p, ".plate .hit >> nth=3");
    expect(!(await p.$eval("#callout", (e) => e.hidden)), "tocar una parte del dibujo no muestra la explicación");
    await tap(p, "#zoom");
    expect(await has(p, "#imgpanel.full"), "«Ver grande» no abre");
    await p.keyboard.press("Escape"); await settle(p);
    expect(!(await has(p, "#imgpanel.full")), "Escape no cierra la imagen grande");
    await tap(p, ".how summary");
    await tap(p, "#how-go");
  }],
  ["Lección guiada completa (7 pasos) con resumen de cambios", async (p) => {
    await go(p, "guia-capas");
    const act = async (t) => { await p.click(`#gact >> text=${t}`, { timeout: 3000 }); await settle(p); };
    await act("Entendido, sigamos");
    expect((await p.$$("#g-img *")).length > 0, "la imagen de la lección sale vacía");
    await act("Ya la entendí");
    for (let k = 0; k < 8 && (await has(p, "#gact >> text=Siguiente paso")); k++) await act("Siguiente paso");
    await act("Listo, pregúntame");
    await tap(p, ".g-opts button >> nth=0");
    await act("Sigamos");
    await act("Sigamos");
    await act("Escribir mi explicación");
    await send(p, "La Tierra tiene corteza, manto y núcleo, y el manto es la capa más grande", 600);
    await act("Sigamos al mini-quiz");
    for (let k = 0; k < 8 && (await has(p, ".g-opts button:not([disabled])")); k++) { await tap(p, ".g-opts button:not([disabled]) >> nth=0"); if (await has(p, "#gact >> text=Sigamos")) await act("Sigamos"); }
    expect(await has(p, ".diff"), "no apareció el resumen de cambios");
    expect((await text(p, "#gplan summary")).includes("7/7"), "el plan no quedó completo");
  }],
  ["Tutor: modos Fable 5.2 / Rápido / Ahorro, detener, error, socrático y truco", async (p) => {
    await go(p, "tutor");
    await send(p, "¿Qué es la astenosfera?");
    let c = await p.evaluate(() => window.__mock.calls.sample.at(-1));
    expect(c && c.model === "claude-fable-5-2", "el modo Fable no pidió claude-fable-5-2");
    expect((await lastTu(p)).includes("<b>sin HTML</b>"), "la respuesta no se muestra como texto plano");
    await tap(p, "#model-chip"); await tap(p, "#pop button >> text=Rápido");
    await send(p, "¿Y la litosfera?");
    c = await p.evaluate(() => window.__mock.calls.sample.at(-1));
    expect(c.tier === "quick" && !c.model, "el modo Rápido no usó el modelo rápido");
    await p.fill("#ask", "Pregunta larga para detener"); await p.keyboard.press("Enter"); await p.waitForTimeout(25);
    await tap(p, "#send-btn");
    await p.waitForTimeout(150);
    expect((await lastTu(p)).includes("Detenido"), "el botón de detener no detuvo la respuesta");
    await send(p, "[FALLA] prueba");
    expect((await lastTu(p)).includes("Espera un momento"), "el error de límite no muestra un mensaje claro");
    await tap(p, "#model-chip"); await tap(p, "#pop button >> text=Ahorro");
    const before = await p.evaluate(() => window.__mock.calls.sample.length);
    await send(p, "¿Qué es la astenosfera?");
    expect((await p.evaluate(() => window.__mock.calls.sample.length)) === before, "el modo Ahorro gastó una llamada a Claude");
    expect((await lastTu(p)).includes("temario"), "el modo Ahorro no respondió con el temario");
    await go(p, "tutor");
    if (await has(p, "#new-chat")) await tap(p, "#new-chat");
    await tap(p, '[data-tstyle="socratico"]');
    await send(p, "¿Qué es la astenosfera?");
    expect((await lastTu(p)).startsWith("Pista"), "el estilo socrático no dio una pista");
    await go(p, "t-capas");
    await tap(p, '#sugg [data-sugg="truco"]'); await p.waitForTimeout(400);
    expect((await lastTu(p)).includes("Truco"), "el chip «Truco para recordar» no respondió");
  }],
  ["Diagramas al vuelo: con Claude (texto escapado) y en modo Ahorro", async (p) => {
    await go(p, "t-capas");
    await tap(p, '#sugg [data-sugg="diagrama"]'); await p.waitForTimeout(400); await settle(p);
    expect((await p.$$("#thread .dgm .dgm-node")).length === 3, "el diagrama de Claude no se dibujó con sus 3 partes");
    expect(!(await p.evaluate(() => window.__xss)), "¡se ejecutó HTML que venía en el diagrama!");
    expect((await text(p, "#thread .dgm")).includes("<img"), "el texto del diagrama no se mostró como texto plano");
    await tap(p, "#model-chip"); await tap(p, "#pop button >> text=Ahorro");
    await go(p, "t-capas");
    await tap(p, '#sugg [data-sugg="diagrama"]'); await p.waitForTimeout(450); await settle(p);
    expect((await p.$$("#thread .msg.tu:last-child .dgm-node")).length >= 3, "en modo Ahorro no se armó el diagrama con los pasos del tema");
  }],
  ["Simulador bajo presión: saltar, cambiar, nota, mapa, por qué fallaste y enlaces a lecciones", async (p) => {
    await go(p, "simulacro");
    await tap(p, "#go");
    await tap(p, "#skip");
    for (let k = 0; k < 22 && (await has(p, "#next")); k++) {
      await tap(p, '.opts [data-k="0"]');
      if (k % 5 === 0) await tap(p, '.opts [data-k="1"]');
      await tap(p, "#next");
    }
    expect((await text(p, "h1.title")).startsWith("Hoy sacarías"), "no mostró la nota");
    expect((await p.$$(".simmap .sm")).length === 20, "el mapa no tiene las 20 preguntas");
    expect((await p.$$(".sim-notes li")).length >= 3, "el mapa no explica tiempo, cambios y saltos");
    if (await has(p, "[data-diag]")) { await tap(p, '[data-diag="leimal"] >> nth=0'); expect(await has(p, ".notice"), "no dice el error más común"); }
  }],
  ["Preguntas estilo profe: se crean, se escapan y se pueden repetir", async (p) => {
    await go(p, "simulacro");
    if (await has(p, "#again")) await tap(p, "#again");
    await tap(p, "#style-go"); await p.waitForTimeout(300); await settle(p);
    expect((await text(p, "#crumb")).includes("Estilo profe"), "no empezó el simulacro estilo profe");
    expect(!(await p.evaluate(() => window.__xss)), "¡se ejecutó HTML de la IA!");
    for (let k = 0; k < 12 && (await has(p, "#next")); k++) { await tap(p, '.opts [data-k="1"]'); await tap(p, "#next"); }
    await tap(p, "#again");
    expect(await has(p, "#style-again"), "no se puede repetir el último simulacro estilo profe");
  }],
  ["Examen pasado: tarjetas, «ya lo entiendo» y filtro por tema", async (p) => {
    await go(p, "pasado");
    const left0 = await text(p, ".card .delta");
    await tap(p, "#pq-start");
    await p.keyboard.press("Enter"); await settle(p);
    expect(await has(p, ".past details[open]"), "«Ver la respuesta» no muestra la explicación");
    await p.keyboard.press("2"); await settle(p);
    await tap(p, "#pq-quit");
    expect((await text(p, ".card .delta")) !== left0, "«Sí, ya lo entiendo» no cambió el avance");
    await go(p, "pasado-capas");
    expect((await text(p, "h1.title")).includes("Las capas"), "el filtro por tema no funciona");
  }],
  ["Noche antes y día del examen: checklist guardado, respiración y repaso de 10", async (p) => {
    await go(p, "examen");
    await tap(p, '[data-eve="bulto"]');
    expect(((await store(p)).eve || {}).bulto, "el checklist no se guardó");
    await tap(p, "#breath-go"); await p.waitForTimeout(1100);
    expect((await text(p, "#breath-txt")).includes("respiración 1 de 3"), "la respiración no avanza");
    await tap(p, "#ten");
    expect((await text(p, "#crumb")).includes("1/10"), "el repaso de 10 no tiene 10 preguntas");
  }],
  ["Google Calendar: agrega eventos, maneja un corte y no duplica", async (p) => {
    await go(p, "hoy");
    if (!(await has(p, "#cal-go"))) throw new Fail("no aparece el botón de Google Calendar");
    const n = Number((await text(p, "#cal-go")).match(/\d+/)[0]);
    await tap(p, "#cal-go"); await p.waitForTimeout(300); await settle(p);
    expect((await text(p, "#cal-msg")).includes("Puede que el evento"), "el corte no avisa que revise el calendario");
    await tap(p, "#cal-go"); await p.waitForTimeout(400); await settle(p);
    const calls = await p.evaluate(() => window.__mock.calls.mcp);
    expect(calls.length === n + 1, `esperaba ${n + 1} llamadas (una repetida por el corte), hubo ${calls.length}`);
    expect(calls[0].startTime && calls[0].endTime && calls[0].summary, "el evento no tiene título u horas");
    expect((await text(p, "#cal-card")).includes("Ya está todo") || (await text(p, "#cal-card")).includes("Tu plan ya está"), "no confirma que terminó");
  }, { mcpFailAt: 3 }],
  ["Subir y Entender: crea un tema propio (escapado), se practica y se borra", async (p) => {
    await go(p, "subir");
    await p.fill("#up-text", "Mis apuntes de fotosíntesis");
    await tap(p, "#up-go"); await p.waitForTimeout(300); await settle(p);
    expect((await p.evaluate(() => location.hash)).startsWith("#t-u"), "no abrió el tema nuevo");
    expect(!(await p.evaluate(() => window.__xss)), "¡se ejecutó HTML de la IA en el tema!");
    await tap(p, "#practice");
    expect((await text(p, "#crumb")).includes("Práctica del tema"), "no se puede practicar el tema propio");
    await p.goBack(); await settle(p);
    await tap(p, "#del-topic"); await tap(p, "#del-topic");
    expect(((await store(p)).custom || []).length === 0, "el tema propio no se borró");
  }],
  ["Ajustes: tema oscuro, idioma, letra fácil, solo temario y se recuerdan al recargar", async (p) => {
    await go(p, "hoy");
    await tap(p, "#theme-btn");
    const th = await p.evaluate(() => document.documentElement.dataset.theme);
    if (p.viewportSize().width < 960) await tap(p, "#menu-btn");
    if (!(await p.$eval('#side details[data-sec="ajustes"]', (d) => d.open))) await tap(p, '#side details[data-sec="ajustes"] > summary');
    await tap(p, '#side [data-lang="es"]');
    expect(await p.evaluate(() => document.body.dataset.lang === "es"), "el idioma no cambió");
    await tap(p, '#side [data-font="readable"]');
    expect(await p.evaluate(() => document.body.classList.contains("readable")), "la letra fácil de leer no se activó");
    await tap(p, '#side [data-syl="off"]');
    await p.reload(); await settle(p);
    expect((await p.evaluate(() => document.documentElement.dataset.theme)) === th, "el tema de color no se recordó");
    expect(await p.evaluate(() => document.body.dataset.lang === "es"), "el idioma no se recordó");
    expect((await store(p)).onlySyl === false, "«Todo / Solo temario» no se recordó");
    expect((await p.evaluate(() => window.__mock.calls.db.length)) >= 1, "el progreso no se envió a tu cuenta");
  }],
  ["Funciones de la ampliación: temario oficial, pareo y simulacro completo abren sin errores", async (p) => {
    for (const r of ["temario", "pareo", "completo"]) { await go(p, r); expect(await has(p, "h1"), `«${r}» no tiene título`); expect((await overflow(p)) <= 2, `«${r}» se sale de la pantalla`); }
  }],
  ["Sin Claude (fuera de la app de Claude): todo funciona y el tutor responde con el temario", async (p) => {
    await go(p, "tutor");
    await send(p, "¿Qué hace la mitocondria?");
    expect((await lastTu(p)).includes("temario"), "sin Claude el tutor no responde");
    await go(p, "guia-capas");
    expect(await has(p, "#gact"), "sin Claude la lección guiada no abre");
  }, { caps: [] }],
];

async function run(browser, log) {
  const results = [];
  const only = process.env.FLUJO ? process.env.FLUJO.toLowerCase() : null;
  for (const [name, fn, opts = {}] of FLOWS) {
    if (only && !name.toLowerCase().includes(only)) continue;
    for (const [vp, scheme, tag] of [[{ width: 1366, height: 1024 }, "dark", "iPad"], [{ width: 390, height: 844 }, "light", "celular"]]) {
      const { ctx, page, problems } = await newPage(browser, { vp, scheme, ...opts });
      const t0 = Date.now();
      let ok = true, why = "";
      try {
        await page.goto(URL + "#hoy"); await settle(page);
        await fn(page);
        const of = await overflow(page);
        if (of > 2) { ok = false; why = `se sale ${of}px de la pantalla`; }
        if (problems.length) { ok = false; why = problems.join(" · "); }
      } catch (e) { ok = false; why = (e instanceof Fail ? "" : "Falló un paso: ") + String(e.message).split("\n")[0].slice(0, 200); }
      results.push({ name, tag, ok, why, ms: Date.now() - t0 });
      log(`  ${ok ? "✅" : "❌"} [${tag}] ${name}${ok ? "" : " — " + why}`);
      await ctx.close();
    }
  }
  return results;
}
module.exports = { run };
