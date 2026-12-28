# Cubilete

Póker de dados para 2 a 20 jugadores: **cada uno en su móvil**, con una sala de código de 5, o todos en **un solo móvil**, pasándolo de mano en mano.

- Portada: crear sala, entrar con un código (o con un enlace `?sala=ABCDE`) o jugar en un solo móvil.
- Sala en red: el anfitrión elige rondas, añade bots, saca a gente y empieza. Todos ven rodar los mismos dados en directo. Si el anfitrión se va, otro coge el relevo; si alguien se queda sin red o 75 s sin tocar nada, el bot juega ese turno.
- Código de la sala: `js/sala.js` (reglas, sin DOM ni red), `js/room.js` (anfitrión, entradas, relevo, vuelta tras recargar) y `js/network.js` (la red de Pique, MQTT, con otro prefijo). `?net=local` juega entre pestañas del mismo navegador, sin internet.
- `js/version.js`: huella de lo publicado, la escribe `npm test`. **Hay que pasar las pruebas antes de publicar**: con ella los móviles con una versión vieja se recargan solos.
- Un solo móvil: misma distribución que la sala. Añade jugadores (el nombre se escribe en su propia fila) y bots; elige partida corta, media o larga (3, 7 o 14 rondas) o el número exacto (1–14; de serie, 3).
- Cada turno: hasta 3 tiradas. Toca el tapete para lanzar, o mantén y arrastra para apuntar como un tirachinas. Tras la primera, toca los dados que quieras relanzar.
- Dados 3D (CSS) con física sencilla; si sale una jugada buena se destaca.
- Apunta la tirada en una casilla libre de tu cartilla (si no puntúa, se tacha con 0) y pasa al siguiente.
- Cartilla: Unos…Seises (suma), Pareja, Doble pareja, Trío, Full 25, Póker 35, Escalera 40, Repóker 50, Dado más alto (su valor). Bonus +35 si los números suman ≥ 63 (solo con 6 rondas o más). Con los mismos puntos se comparte el puesto.
- Personaje: en la sala, tocando la cabeza de tu fila (o la de cada uno, en un solo móvil). `js/aspecto.js` y `js/gorros.js` (listas), `js/cabeza.js` (la cabeza junto a cada nombre y el muñeco, pintados por código, sin 3D) y `js/editor.js` son los mismos archivos que en Pique; `cab`, `marca` y `rico` ponen la cabeza en cualquier texto.
- `js/mano.js`: la mano que enseña el gesto la primera vez. Qué señala lo decide `whatNext` en `app.js`; después avisan las llamadas a la acción.
- `js/caras.js`: caritas para mandar mientras juegan los demás (solo en sala; pasan por el anfitrión, una por segundo).
- `js/compartir.js`: la imagen del podio que se manda al grupo desde el final.
- Móviles justos: si los dados van a menos de unos 33 por segundo dos veces, se pone la clase `lite` (sin desenfoques ni filtros) y se recuerda una semana. `?lite=1` la fuerza.
- El modo de un solo móvil funciona sin conexión tras abrirlo una vez (`sw.js`: al añadir un archivo, ponlo en su lista).
- Música tranquila (lobby, partida y final) y sonidos en todo; se apagan por separado en Ajustes. `js/audio.js` decide qué suena; `js/audio-player.js` es el mismo motor que en El Caballero. Se componen en `tools/audio/` y `node tools/audio/render.mjs` genera `audio/` y `js/audio-data.js` (solo en macOS).

Estático (HTML/CSS/JS sin build). Tests: `npm test`.
