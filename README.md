# Vínculo

PWA de preguntas en grupo: cuatro pistas, una conexión. HTML, CSS y JavaScript sin dependencias ni compilación.

- Probar en local: `python -m http.server 8123` y abrir http://localhost:8123
- Pruebas: `node --test`
- Instalar en el móvil: hay que publicar la carpeta en un sitio con HTTPS (GitHub Pages, Netlify…). Por la IP local se juega, pero no se instala ni funciona sin conexión.
- Añadir tarjetas: copiar un objeto en `cards.js` con un `id` nuevo, un `tema` de `TEMAS` y `dificultad` `facil` o `normal`.
- Las tarjetas creadas desde la app se guardan solo en ese móvil (`localStorage`).
- Al publicar cambios, subir el número de `CACHE` en `sw.js`.

`game.js` contiene las reglas, `app.js` las pantallas, `confetti.js` el confeti y `sw.js` el modo sin conexión.
