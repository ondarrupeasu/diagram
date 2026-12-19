# Diagram — qué es nuestro y qué es de EasySchematic

Versión modificada de [EasySchematic](https://github.com/duremovich/EasySchematic) (v0.45.0, commit `31c156e`), de duremovich.
Licencia **AGPL-3.0** (ver `LICENSE`), también para lo añadido aquí. Modificada desde el 19-12-2026.
Web: `diagram.cinemafilmak.com` (hasta el 19-12-2026, «Diagrams» en `diagrams.`; la carpeta, la rama y `src/diagrams/` conservan ese nombre).

## Lo añadido (`src/diagrams/`)
- **Comprobar** (`rules.ts`, `texts.ts`, `CheckPanel.tsx`, `insertConverter.ts`): señales, conectores, distancias y HD/4K, con el porqué y el arreglo. ES/EU/EN (el euskera, sin revisar).
- **Ver señal** (`SignalFlow.tsx`, `flow.css`, `signalFlow()` en `rules.ts`): animación del sentido de la señal. Se apaga sola al exportar.
- **Ejemplos** (`examples/`): plató de Tartanga, Spot Astea 2026 (pasado a mano del draw.io de Alex) y ejemplo con fallos, en el menú File.
- **Equipos de Tartanga** que no estaban en su biblioteca (`tartangaDevices.json`).
- Pruebas: `src/__tests__/diagramsCheck.test.ts`.

- **Identidad** (`site.ts`): nombre, icono, «About» con el crédito y el enlace al código. Sin cuenta, nube, envíos a su biblioteca ni página de presentación: sólo funcionan en su web. La biblioteca grande se sigue leyendo de `api.easyschematic.live`; sin conexión quedan los 568 incluidos, más la copia que guarda el navegador tras la primera visita.

Archivos suyos tocados, con lo mínimo: `App.tsx`, `MenuBar.tsx`, `OffsetEdge.tsx`, `templateApi.ts`, `DeviceEditor.tsx`, `AboutDialog.tsx`, `ErrorBoundary.tsx`, `MobileGate.tsx`, `main.tsx`, `store.ts` (esquema inicial), `index.html`, `vite.config.ts`. Quitados: `LandingPage.tsx`, sus imágenes promocionales y sus workflows de GitHub.

## Traer sus mejoras
Rama `master` = la suya, intacta (sólo en local). Rama `diagrams` = la nuestra y la que se publica (remoto `origin`). El remoto `upstream` tiene el push bloqueado.

    git fetch upstream && git merge upstream/master
    npx vitest run && npm run build

## Publicar
GitHub Pages, a mano, desde la acción «Publicar» (`.github/workflows/pages.yml`), como Puzzle y KeyLab. Cada vez con el OK de Alex y una línea en `missioncontrol/RELEASES.md`. El código publicado y la web salen del mismo commit: así se cumple la AGPL.

- Primera vez: crear el repo público antes que el apunte DNS (`diagram` CNAME `ondarrupeasu.github.io`), para que nadie ocupe el subdominio.
- Escribir al autor (el texto lo aprueba Alex).
- Este código no se copia a las apps de la suite.
