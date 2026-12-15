# Stick’n Peel para desarrolladores

Cómo correrlo y qué hace cada archivo. Para conocer el juego, ve el [README](README.md).

## Correrlo

Es un sitio estático: HTML, CSS y JavaScript puro con módulos, sin paso de compilación ni dependencias. Sírvelo con cualquier servidor local desde la carpeta del proyecto:

```bash
python3 -m http.server 5177    # http://localhost:5177
```

Los módulos no funcionan abriendo el archivo directo (`file://`). Para probar en el celular, abre la dirección de tu compu en la misma red Wi-Fi. Jugar sin internet (el service worker) solo funciona en https o en localhost.

## Estructura

| Archivo | Qué hace |
|---|---|
| `js/engine.js` | Las reglas, sin nada de pantalla: una jugada entera es un generador que resuelve paso por paso (pieza, líneas, jefe, mecánicas, piezas nuevas, fin) |
| `js/catalog.js` | La lista de todas las mecánicas: nombre, tipo, valores y su tarjeta del «?». El motor toma de aquí sus valores |
| `js/levels.js` | Los 200 niveles de los 20 cuadernos, como datos |
| `js/rng.js` | Azar con semilla: el mismo diseño arma siempre el mismo tablero y una partida se puede repetir exacta |
| `js/main.js` | Pantallas, animación de cada paso de la jugada, festejos, guardado y ajustes |
| `js/stage.js` | El tablero, la charola y la pieza arrastrada en un solo lienzo WebGL con PixiJS |
| `js/books.js` | Las libretas: portada, librero y camino de niveles |
| `js/art.js` | Todos los dibujos hechos con código: Mochi, el logo, iconos, medallas y la mano que señala |
| `js/fx.js`, `js/sounds.js` | Sonidos: recetas de la Sound Machine que se tocan al momento con Web Audio |
| `js/haptics.js` | Vibraciones |
| `css/game.css` | Todo el estilo: plano pastel, botones de cartulina, stickers y modales |
| `img/` | Texturas horneadas (cartulina, papel, diurex) y el letrero del logo |
| `icons/`, `manifest.webmanifest`, `sw.js` | App instalable que funciona sin internet |
| `vendor/` | PixiJS, dentro del proyecto para jugar sin internet |

## Guardado

Todo vive en el `localStorage` del navegador, sin servidor:

| Clave | Qué guarda |
|---|---|
| `pipo-save` | La partida de Infinito a medias |
| `pipo-level` | El nivel de un cuaderno a medias, con las ayudas que dio |
| `pipo-helps` | Tus ayudas guardadas |
| `pipo-sound`, `pipo-haptics` | Sonido y vibración, apagados hasta que el jugador los prende |
| `pipo-data` | La versión del formato del guardado |

Las pruebas del motor, el laboratorio de bots y las herramientas que hornean texturas e iconos viven fuera del repo.
