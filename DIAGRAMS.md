# Diagrams — qué es nuestro y qué es de EasySchematic

Versión modificada de [EasySchematic](https://github.com/duremovich/EasySchematic) (v0.45.0, commit `31c156e`), de duremovich.
Licencia **AGPL-3.0** (ver `LICENSE`), también para lo añadido aquí. Modificada desde el 19-12-2026.
Uso previsto: `diagrams.cinemafilmak.com`. **Sin publicar**: hace falta el OK de Alex.

## Lo añadido (`src/diagrams/`)
- **Comprobar** (`rules.ts`, `texts.ts`, `CheckPanel.tsx`, `insertConverter.ts`): señales, conectores, distancias y HD/4K, con el porqué y el arreglo. ES/EU/EN (el euskera, sin revisar).
- **Ver señal** (`SignalFlow.tsx`, `flow.css`, `signalFlow()` en `rules.ts`): animación del sentido de la señal. Se apaga sola al exportar.
- **Ejemplos** (`examples/`): plató de Tartanga, Spot Astea 2026 (pasado a mano del draw.io de Alex) y ejemplo con fallos, en el menú File. Decidir con Alex cuáles se publican.
- **Equipos de Tartanga** que no estaban en su biblioteca (`tartangaDevices.json`).
- Pruebas: `src/__tests__/diagramsCheck.test.ts`.

Archivos suyos tocados, con lo mínimo: `App.tsx`, `MenuBar.tsx`, `OffsetEdge.tsx`, `templateApi.ts`.

## Traer sus mejoras
Rama `master` = la suya, intacta. Rama `diagrams` = la nuestra. El remoto `upstream` tiene el push bloqueado.

    git fetch upstream && git merge upstream/master
    npx vitest run && npm run build

## Antes de publicar
- Nombre y logo propios, crédito al autor y aviso de versión modificada a la vista.
- Enlace visible al código fuente de la versión publicada (lo exige la AGPL).
- Decidir qué se hace con su «Log in» y su nube, que no funcionan desde otro dominio.
- Escribir al autor (el texto lo aprueba Alex).
- Este código no se copia a las apps de la suite.
