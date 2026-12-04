# Estudio para la convocatoria · Make-up Science Test (4 dic 2026)

Paquete de estudio bilingüe (español / inglés) de **Geología** y **La Célula**, 7.º grado.
*Bilingual study pack (Spanish / English) for Geology and The Cell, 7th grade.*

| # | Archivo · File | Qué es · What it is |
|---|---|---|
| 01 | `01-PRD-plan-del-material.pdf` | PRD: diagnóstico, objetivos, alcance y entregables · *requirements* |
| 02 | `02-plan-de-estudio-por-dias.pdf` | Plan día por día, 26 nov – 4 dic · *day-by-day plan* |
| 03 | `03-presentacion-diapositivas.pdf` | Presentación de 39 diapositivas · *slides* |
| 04 | `04-PDF-de-estudio-teoria.pdf` | Toda la teoría con diagramas · *full theory* |
| 05 | `05-resumen-examenes-pasados.pdf` | Resumen de los temas + cada pregunta de los exámenes pasados · *summary + every past-test item* |
| 06 | `06-practica-examen.pdf` | 2 exámenes de práctica con clave · *2 practice tests with key* |
| 07 | `07-guia-de-estudio.pdf` | Método, tarjetas, plantillas, videos de YouTube · *study guide* |
| 08 | `08-video-repaso.mp4` | Video de repaso de 16 min (sin voz) · *16-min review video (no voice)* |
| ★ | `app-entender.html` | **App «Entender»** (Fase 1 web de los documentos maestros y la Biblia Maestra): **📑 Diapositivas de tu profe** (las 8 presentaciones de clase en inglés y español: ideas para leer y escuchar, «Pregúntame» por presentación, ⚡ Repaso relámpago de 12 preguntas, y el tutor responde con las mismas palabras de las diapositivas), **Taller de respuestas** (descifra qué pide la pregunta, plantillas y conectores en inglés, ideas del profe que se marcan en vivo, corrección y «Mejórala»), **Palabras del examen** (escribir el término exacto en inglés, con pista y audio), **Mi plan para el examen** (camino de pasos por tema con nota objetivo y nota prevista, «Seguir el plan», 🔥 racha y ⚡ puntos), **Quiz a tu medida** con panel ¡Bien!/Casi y «¿Por qué?», **Escanear** (explicar, traducir, resumir, hacer preguntas de una foto), simulacro con navegador de preguntas y ⚑ marcar, Lección guiada que combina Claude (conversa), Codex (plan y resumen de cambios) y Gemini (imagen y chequeos), «Examen pasado: tus fallos», Sistema de Entender en 5 pasos con imagen tocable (diagrama, proceso, mapa mental, comparación, línea de tiempo, ejemplo), FSRS-6 con 2 botones y gestos, tutor Feynman con chips, Solo lo difícil / Solo mis fallos, retos «¿Quién soy?», modo TDAH, voz primero, letra fácil de leer, Claro / Oscuro, Subir y Entender, recordatorios en Google Calendar, Modo Pánico y simulacro con tachado y «Hoy sacarías» ([abrir](https://claude.ai/artifact/DWHg9mvRsX87YFjpJPUUwF)) |
| 🧪 | `test/` | **Prueba antes de entregar**: `node estudio-convocatoria/test/run.cjs` revisa el contenido, la velocidad, **todos los botones de cada pantalla** (iPad y celular) y los flujos completos con Claude, voz y Calendar simulados; deja el reporte en `test/report/REPORTE.md` ([cómo usarla](test/README.md)) |
| ★ | `resumen-interactivo.html` | Resumen interactivo para el celular: diagnóstico, temas, examen pasado con modo práctica y tarjetas · *interactive summary* ([abrir](https://claude.ai/artifact/2zbCJnWytaoMLAtBFS9KUs)) |

**Orden sugerido · Suggested order**: 01 → 02 → (04 + 03) → 05 → 07 + 08 → 06.

## Regenerar · Rebuild

Los archivos fuente están en `src/` (Markdown + SVG). Requiere Python 3 (`pip install markdown`), Node con Playwright y ffmpeg.

```bash
src/build.sh          # todos los PDF
src/build.sh video    # PDF + video MP4
```
