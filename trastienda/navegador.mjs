// config.js y precio.js son scripts de la página y cuelgan lo suyo de window. Aquí no hay navegador:
// con esto el servidor usa esos mismos archivos, sin copiar ni una regla.
globalThis.window ??= globalThis
