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
  ["Mi plan: camino de pasos, nota objetivo, nota prevista y «Seguir el plan»", async (p) => {
    await go(p, "hoy");
    expect((await text(p, ".say")).length > 5, "la mascota no dice nada en la portada");
    expect(/\d/.test(await text(p, "#streak-n")) && /\d/.test(await text(p, "#xp-n")), "faltan los contadores 🔥 y ⚡");
    await tap(p, "#follow-plan");
    expect((await p.evaluate(() => location.hash)).startsWith("#guia-"), "«Seguir el plan» no abrió el primer paso (lección)");
    await go(p, "plan");
    const n = (await p.$$(".pnode")).length;
    expect(n >= 20, `el camino tiene muy pocos pasos (${n})`);
    expect((await p.$$(".pnode.now")).length === 1, "no se marca el paso actual");
    const g0 = await text(p, "#goal-btn"); await tap(p, "#goal-btn");
    expect((await text(p, "#goal-btn")) !== g0, "no se puede cambiar la nota objetivo");
    await tap(p, "#pred");
    expect(!(await p.$eval("#pred-detail", (e) => e.hidden)), "«Toca para ver qué puedes mejorar» no muestra nada");
    const m0 = await text(p, "#path-mod"); await tap(p, "#path-mod");
    expect((await text(p, "#path-mod")) !== m0, "no se puede cambiar de materia en el camino");
    await tap(p, ".pnode button >> nth=3");
    expect((await p.evaluate(() => location.hash)).startsWith("#quiz-"), "el paso «Quiz» no abre el quiz");
  }],
  ["Quiz a tu medida: panel ¡Bien!/Casi, ¿Por qué?, Continuar y guarda el resultado", async (p) => {
    await go(p, "quiz-capas");
    let total = 0;
    for (let k = 0; k < 8 && (await has(p, "[data-qo]:not([disabled])")); k++) {
      await tap(p, "[data-qo] >> nth=0");
      expect(await has(p, ".qsheet"), "no aparece el panel de respuesta");
      if (await has(p, "#qz-why")) { await tap(p, "#qz-why"); expect((await text(p, ".qsheet")).length > 20, "«¿Por qué?» no explica"); }
      await tap(p, "#qz-next"); total++;
    }
    expect(total >= 4, `el quiz tiene muy pocas preguntas (${total})`);
    expect((await has(p, "#qz-plan")) || (await has(p, "#qz-again")), "el final del quiz no ofrece seguir o repetir");
    expect(typeof ((await store(p)).quiz || {}).capas === "number", "no se guardó el resultado del quiz");
  }],
  ["Escanear: elegir «Traducir», tomar la foto y que el tutor la reciba", async (p) => {
    await go(p, "tutor");
    await tap(p, "#plus-btn");
    await tap(p, "#pop button >> text=Escanear");
    const [chooser] = await Promise.all([p.waitForEvent("filechooser", { timeout: 3000 }), p.click("#pop button >> text=Traducir")]);
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    await chooser.setFiles({ name: "apuntes.png", mimeType: "image/png", buffer: png });
    await p.waitForTimeout(500); await settle(p);
    const last = await p.evaluate(() => window.__mock.calls.sample.at(-1));
    expect(last && /Traduce/.test(last.last), "el tutor no recibió la orden de traducir la foto");
    expect((await p.$$eval("#thread .msg.me", (e) => e.at(-1).textContent)).includes("foto"), "el mensaje no muestra la foto adjunta");
  }],
  ["Tutor: fuente «Basado en tu temario» y cuántas veces usaste Claude hoy", async (p) => {
    await go(p, "t-capas");
    await send(p, "¿Qué es la litosfera?", 600);
    expect((await text(p, "#thread .msg.tu:last-child")).includes("Basado en tu temario"), "falta la etiqueta de la fuente");
    await tap(p, "#model-chip");
    expect(/hoy usaste Claude [1-9]/.test(await text(p, "#pop")), "el menú no muestra cuántas veces usaste Claude hoy");
  }],
  ["Simulacro con navegador de preguntas: marcar ⚑, saltar a otra y volver", async (p) => {
    await go(p, "simulacro");
    await tap(p, "#go");
    expect((await p.$$(".simnav .nv")).length === 20, "el navegador no muestra las 20 preguntas");
    await tap(p, "#flag");
    expect((await p.$$(".simnav .nv.flag")).length === 1, "no se marcó la pregunta para revisar");
    await tap(p, '.simnav [data-nv="5"]');
    expect((await text(p, "#crumb")).includes("6/20"), "no saltó a la pregunta 6");
    await tap(p, '.opts [data-k="0"]');
    await tap(p, '.simnav [data-nv="0"]');
    expect((await p.$$(".simnav .nv.ans")).length === 1, "la respuesta de la pregunta 6 no quedó guardada");
    await tap(p, "#finish"); await tap(p, "#finish");
    expect((await text(p, "h1.title")).startsWith("Hoy sacarías"), "«Terminar ya» no termina el simulacro");
  }],
  ["Taller de respuestas: errores del examen, materias, plantillas y lista de preguntas", async (p) => {
    await go(p, "taller");
    expect((await text(p, "h1.title")).includes("Aprende a escribir"), "no abre el taller");
    expect((await p.$$(".err-list li")).length === 3, "faltan tus 3 errores al escribir");
    expect((await p.$$(".wlist .wrow")).length >= 10, "faltan preguntas en el taller");
    await tap(p, '[data-tm="cell"]');
    expect(await has(p, '.wrow[href="#escribir-c-l3"]'), "no cambia a La Célula");
    await tap(p, ".how summary");
    expect((await p.$$(".tpl-f")).length === 5, "faltan las plantillas para memorizar");
  }],
  ["Descifra la pregunta: 6 rápidas, resalta la palabra que manda y guarda el récord", async (p) => {
    await go(p, "descifra");
    for (let k = 0; k < 6; k++) {
      await p.keyboard.press("2"); await settle(p);
      expect(await has(p, ".qsheet"), "no muestra qué pide la pregunta");
      expect(await has(p, ".qcard mark"), "no resalta la palabra que manda");
      await tap(p, "#dec-next");
    }
    expect(await has(p, "#dec-again"), "Descifra no termina");
    expect(((await store(p)).decode || {}).n === 1, "no se guardó el récord");
    await tap(p, "#dec-again");
    expect(await has(p, "[data-dv]:not([disabled])"), "«Otra ronda» no empieza de nuevo");
  }],
  ["Escribir con plantilla: huecos, conectores, ideas en vivo, corrección escapada y «Mejórala»", async (p) => {
    await go(p, "escribir-c-s3");
    const val = () => p.$eval("#wr-text", (e) => e.value);
    expect((await val()).includes("___"), "la plantilla no aparece");
    expect((await text(p, "#wr-pts")).startsWith("≈ 0/"), "la plantilla sola da puntos");
    await p.$eval("#wr-text", (e) => { e.focus(); e.setSelectionRange(0, 0); }); await p.keyboard.press("Tab");
    expect((await p.$eval("#wr-text", (e) => e.value.slice(e.selectionStart, e.selectionEnd))) === "___", "Tab no selecciona el siguiente hueco");
    await p.keyboard.type("they are asexual");
    expect((await val()).includes("both they are asexual"), "no se escribe encima del hueco");
    expect((await p.$$(".wr-keys li.hit")).length >= 1, "las ideas no se marcan en vivo");
    await tap(p, '[data-ins="while"]');
    expect((await val()).includes("while"), "el conector no se inserta");
    await tap(p, "#wr-check"); await p.waitForTimeout(300); await settle(p);
    expect(await has(p, "#wr-again"), "no muestra el resultado con «Mejórala»");
    expect((await text(p, ".hero-sub")).includes("Claude"), "Claude no corrigió la respuesta");
    expect(!(await p.evaluate(() => window.__xss)), "¡se ejecutó HTML de la corrección!");
    expect(typeof (((await store(p)).writing || {})["c-s3"] || {}).l1 === "number", "no se guardó la nota");
    expect((await p.evaluate(() => window.__mock.calls.json.at(-1).model)) === "claude-fable-5-2", "la corrección no usa el modelo del tutor");
    await tap(p, "#wr-again");
    expect((await text(p, "#view .notice")).includes("Antes sacaste"), "«Mejórala» no recuerda la nota anterior");
    expect((await val()).includes("asexual"), "«Mejórala» borró lo que escribiste");
  }],
  ["Escribir sin ayuda (sin Claude): sin pistas, corrección por palabras clave y nota guardada", async (p) => {
    await go(p, "escribir-g-s7");
    await tap(p, '[data-lv="2"]');
    expect(!(await has(p, ".wr-keys")), "«Sin ayuda» sigue mostrando las ideas");
    expect(!(await p.$eval("#wr-text", (e) => e.value)), "«Sin ayuda» deja la plantilla");
    await tap(p, "#wr-check");
    expect(await has(p, "#wr-empty"), "deja revisar una respuesta vacía");
    await p.fill("#wr-text", "Weathering breaks rocks into pieces in place, while erosion moves the pieces to another place.");
    await p.keyboard.press("Control+Enter"); await settle(p);
    expect((await text(p, ".hero-sub")).includes("palabras clave"), "sin Claude no corrige por palabras clave");
    expect((await p.$$(".wr-keys li.hit")).length >= 2, "no reconoce las ideas correctas");
    expect((((await store(p)).writing || {})["g-s7"] || {}).l2 === 2, "no se guardó la nota sin ayuda");
    expect(await has(p, 'a.pill[href^="#escribir-"]'), "no ofrece la siguiente pregunta");
  }, { caps: [] }],
  ["Palabras del examen: exacta, casi (ortografía), pista, oír, repetir al final y guardar", async (p) => {
    await go(p, "palabras");
    expect((await p.$$("#wd-in")).length === 1, "no aparece dónde escribir la palabra");
    await tap(p, "#wd-hint");
    expect(/_/.test(await text(p, ".wd-hint")), "la pista no muestra la primera letra");
    await tap(p, "#wd-hear");
    expect((await p.evaluate(() => window.__mock.calls.tts.length)) >= 1, "«Oírla» no habla");
    await tap(p, "#wd-skip");
    expect((await text(p, ".qsheet-h")).includes("Se escribe así"), "«No me la sé» no muestra la palabra");
    const ans = (await text(p, ".wd-ans b"));
    await tap(p, "#wd-next");
    const total = (await text(p, "#crumb")).match(/\/(\d+)/)[1];
    expect(total === "11", `la palabra fallada no se repite al final (${total})`);
    let exact = false;
    for (let k = 0; k < 30 && (await has(p, "#wd-in:not([readonly])")); k++) {
      const isIt = (await text(p, "#crumb")).startsWith("Palabras del examen · 11/");
      await p.fill("#wd-in", isIt ? ans : k === 0 ? "zzzz" : "x"); await p.keyboard.press("Enter"); await settle(p);
      expect(await has(p, ".qsheet"), "no corrige la palabra");
      if (isIt) { expect((await text(p, ".qsheet-h")).includes("Exacta"), `no acepta la palabra exacta (${ans})`); exact = true; }
      await tap(p, "#wd-next");
    }
    expect(exact, "la palabra fallada no volvió al final de la ronda");
    expect(await has(p, "#wd-again"), "la ronda no termina");
    expect(Object.keys((await store(p)).words || {}).length >= 10, "no se guardó tu avance de palabras");
    expect((await text(p, ".wd-miss")).includes(ans), "la palabra fallada no sale en «Para repasar»");
    await tap(p, '[data-wm="cell"]');
    expect((await p.$eval('[data-wm="cell"]', (e) => e.getAttribute("aria-pressed"))) === "true", "no se puede elegir La Célula");
  }],
  ["Palabras: avisa «Casi» si solo falla una letra de la ortografía", async (p) => {
    await go(p, "palabras");
    const pairs = await p.evaluate(() => [...document.querySelectorAll(".qcard .q")].map((e) => e.textContent));
    expect(pairs.length === 1, "no muestra la palabra en español");
    await tap(p, "#wd-skip");
    const en = await text(p, ".wd-ans b");
    await tap(p, "#wd-next");
    // Avanza hasta que vuelva la palabra fallada (al final) y la escribe con un error y luego exacta en otra ronda.
    for (let k = 0; k < 30 && (await has(p, "#wd-in:not([readonly])")); k++) {
      const isIt = (await p.evaluate(() => document.querySelector("#crumb").textContent)).startsWith("Palabras del examen · 11/");
      const base = en.replace(/\s*\(.*\)/, "");
      await p.fill("#wd-in", isIt ? base.slice(0, -1) + (base.endsWith("e") ? "a" : "e") : "nada");
      await p.keyboard.press("Enter"); await settle(p);
      if (isIt) expect((await text(p, ".qsheet-h")).includes("Casi"), `no avisa de la ortografía (${base})`);
      await tap(p, "#wd-next");
    }
    expect(await has(p, "#wd-again"), "la ronda no termina");
  }],
  ["Diapositivas de tu profe: 8 presentaciones, ideas, escuchar, Pregúntame con teclado y resultado", async (p) => {
    await go(p, "profe");
    expect((await p.$$('.wrow[href^="#profe-"]')).length === 8, "no están las 8 presentaciones");
    await go(p, "profe-capas");
    expect((await p.$$(".pf-facts li")).length >= 10, "faltan las ideas de la presentación");
    expect((await text(p, ".pf-facts")).includes("S-waves"), "falta lo de las ondas S");
    await tap(p, "#pf-play");
    expect((await p.evaluate(() => window.__mock.calls.tts.length)) >= 1, "«Escuchar» no habla");
    await tap(p, "#pf-check");
    for (let k = 0; k < 12 && (await has(p, "#pf-show")); k++) {
      await p.keyboard.press("Enter"); await settle(p);
      expect(await has(p, ".pf-ans"), "no muestra la respuesta");
      await p.keyboard.press(k % 2 ? "2" : "1"); await settle(p);
    }
    expect(await has(p, "#pf-again"), "«Pregúntame» no termina");
    expect(typeof (((await store(p)).profe || {}).capas || {}).best === "number", "no se guardó tu resultado");
    expect((await p.$$(".pf-miss li")).length >= 4, "las que no sabías no salen para repasar");
    await tap(p, "#pf-ideas");
    expect(await has(p, ".pf-facts"), "«Ver las ideas» no vuelve a las ideas");
  }],
  ["Repaso relámpago: 12 preguntas de las 8 presentaciones, desde la portada y el día del examen", async (p) => {
    await go(p, "hoy");
    await tap(p, '.hero-actions a[href="#relampago"]');
    expect((await text(p, "#crumb")).includes("/12"), "el repaso relámpago no tiene 12 preguntas");
    for (let k = 0; k < 12 && (await has(p, "#pf-show")); k++) { await tap(p, "#pf-show"); await tap(p, k < 6 ? "#pf-yes" : "#pf-no"); }
    expect((await text(p, ".hero-sub")).includes("6/12"), "no cuenta bien las que sabías");
    await tap(p, "#pf-again");
    expect((await text(p, "#crumb")).includes("1/12"), "«Otras 12» no empieza de nuevo");
    await go(p, "examen");
    expect(await has(p, '#view a[href="#relampago"]'), "el día del examen no ofrece el repaso relámpago");
  }],
  ["Tutor con las diapositivas: usa las palabras de la presentación del tema", async (p) => {
    await go(p, "t-suelo");
    await send(p, "¿Qué es el horizonte B?", 600);
    const last = await p.evaluate(() => window.__mock.calls.sample.at(-1).last);
    expect(last.includes("Diapositivas de clase") && last.includes("Horizon B (subsoil)"), "el tutor no recibe las diapositivas del tema");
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
