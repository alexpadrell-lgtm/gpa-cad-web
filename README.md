# GPA CAD

CAD 2D para iPad y PC: abre DWG y DXF, dibuja, acota, imprime a PDF y exporta DXF. Funciona sin conexión.
Los planos se guardan solo en el dispositivo de cada persona; este repositorio no contiene planos de clientes.

Aplicación: https://alexpadrell-lgtm.github.io/gpa-cad-web/

En el iPad: abrir el enlace en Safari, Compartir, Añadir a pantalla de inicio.

## Código

- `fuente/`: código. `python3 fuente/build.py` genera `docs/`, que es lo que publica GitHub Pages.
- `node fuente/pruebas/probar.cjs URL carpeta plano.dwg [1|2]`: pruebas con Playwright.

## Componentes de terceros

- Lectura de DWG: [LibreDWG](https://github.com/LibreDWG/libredwg) mediante [libredwg-web](https://github.com/mlightcad/libredwg-web) 0.7.11, GPL-3.0 (`LICENSE-GPL-3.0.txt`). `worker.js` lo incluye y se distribuye con la misma licencia.
- Tipografía IBM Plex, licencia SIL OFL 1.1 (`fuente/fuentes/LICENSE`).
