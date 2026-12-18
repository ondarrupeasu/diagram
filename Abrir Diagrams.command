#!/bin/zsh -l
# Abre Diagrams en el navegador de este Mac. Para apagarlo, cierra esta ventana.
cd "$(dirname "$0")"
exec npm run preview -- --host 127.0.0.1 --port 8793 --strictPort ${DIAGRAMS_NO_OPEN:---open}
