# Cubilete

Póker de dados para jugar en **un solo móvil**, pasándolo de mano en mano. Sin salas ni red.

- Lobby: añade jugadores (y bots), elige rondas (1–14).
- Cada turno: hasta 3 tiradas. Toca el tapete para lanzar, o mantén y arrastra para apuntar como un tirachinas. Tras la primera, toca los dados que quieras relanzar.
- Dados 3D (CSS) con física sencilla; si sale una jugada buena se destaca.
- Apunta la tirada en una casilla libre de tu cartilla (si no puntúa, se tacha con 0) y pasa al siguiente.
- Cartilla: Unos…Seises (suma), Pareja, Doble pareja, Trío, Póker (suma), Full 25, Escalera 40, Repóker 50, Dado más alto (su valor). Bonus +35 si los números suman ≥ 63.

Estático (HTML/CSS/JS sin build). Tests: `npm test`.
