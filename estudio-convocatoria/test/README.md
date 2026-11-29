# Prueba de la app «Entender» antes de entregarla

Una sola orden revisa toda la app (`app-entender.html`) en tamaño iPad (modo oscuro) y celular (modo claro):

```bash
python3 estudio-convocatoria/src/app/build_app.py        # 1. arma la app
node estudio-convocatoria/test/run.cjs                     # 2. la prueba completa
node estudio-convocatoria/test/run.cjs --rapido            #    (más corta: no recorre todos los temas)
```

Necesita Node y Playwright con Chromium. No gasta uso de Claude: el tutor, la voz, el dictado,
Google Calendar y el guardado en la cuenta se **simulan** dentro de la página.

## Qué revisa

1. **Contenido**: cada tema tiene mapa, resumen, pasos, ejemplo, preguntas y sus dibujos; ids únicos;
   el plan usa temas que existen; cada pregunta del simulacro tiene su respuesta dentro de las opciones;
   el examen pasado está completo.
2. **Rendimiento**: cuánto tarda en cargar y en abrir cada pantalla, y si hay tareas largas que traben.
3. **Todos los botones**: toca cada botón, enlace, pestaña, menú y parte tocable de cada pantalla y avisa si:
   hay un error de JavaScript, un enlace roto, algo se sale de la pantalla, el botón queda tapado,
   hay una traba de más de 150 ms o un botón no tiene nombre para lectores de pantalla.
4. **Flujos completos** (en iPad y celular): inicio, sesión con atajos y puntos ciegos, imagen tocable,
   lección guiada de 7 pasos, tutor (Fable 5.2, Rápido, Ahorro, detener, error, socrático, truco),
   simulador bajo presión, preguntas estilo profe (con HTML malicioso que NO debe ejecutarse),
   examen pasado, noche antes del examen, Google Calendar con un corte a la mitad, Subir y Entender,
   ajustes que se recuerdan al recargar, temario/pareo/simulacro completo y la app sin Claude.

## Resultado

- En pantalla y en `test/report/REPORTE.md` (más `reporte.json` y capturas en `test/report/shots/`).
- Termina con código **0** si todo pasó y **1** si hay algo que arreglar: **no se entrega con ❌**.
- Los **⚠️ avisos** no bloquean, pero conviene revisarlos.
