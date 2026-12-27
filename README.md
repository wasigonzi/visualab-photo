# VL Studio: web y descarga

- `web/`: `index.html` y `cloud.js`, la capa de cuentas y nube de https://vl-studio-nu.vercel.app. El editor (WebAssembly) se publica junto a ellos.
- `installer/`: `rebrand_exe.py` ajusta empresa y repositorio de actualizaciones del ejecutable; `installer.nsi` crea el instalador con `makensis`.
- `public/VL-Studio-Setup.exe`: instalador para Windows 10 y 11 de 64 bits, sin firma digital.

Basado en PhotoCraft (MIT o Apache-2.0). Avisos en `NOTICE` y `ATTRIBUTION.md`.
