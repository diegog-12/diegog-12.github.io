# Web de Contexto — archivos

## Para empezar
- **Subir todo a Firebase:** sigue `firebase/GUIA-FIREBASE.md`.
- **Probar en tu computadora:** abre `index.html` con un servidor local
  (por ejemplo, la extensión *Live Server* de VS Code). Sin Firebase conectado,
  la web funciona en modo de prueba.

## Lo que más vas a editar
| Archivo | Qué contiene |
|---|---|
| `config.js` | WhatsApp, dirección, horario, Instagram, datos legales, premio de la cartilla |
| `products.js` | La carta: productos, precios, fotos y descripciones |
| `content.js` | Las 103 preguntas del reto, las noticias y los libros de la biblioteca |
| `community.js` | Temas del foro y lista de palabras bloqueadas (al inicio del archivo) |
| `firebase-config.js` | La conexión con tu proyecto de Firebase |
| `img/carta/` | Fotos de los productos |

## Páginas
| Archivo | Página |
|---|---|
| `index.html` | Inicio con el mundo 3D |
| `clasico.html`, `marca.html`, `carta.html`, `delivery.html` | Versión clásica (sin 3D) |
| `reto.html` | Reto de preguntas (a donde llevan los QR) |
| `perfil.html` | Inicio de sesión, perfil, cartilla y lectura |
| `biblioteca.html` | Biblioteca virtual |
| `noticias.html` | Noticias y datos verificados |
| `foro.html` | Foro de la comunidad |
| `caja.html` | Pantalla de caja para validar premios (personal autorizado) |
| `qr.html` | Códigos QR para imprimir |
| `privacidad.html` | Aviso de privacidad |

## Código (no hace falta tocarlo)
`styles.css` (diseño), `script.js` (carrito, carta, chat), `app.js` (cuentas, sellos, escáner),
`firebase-backend.js` (conexión con Firebase), `scene3d.js` (mundo 3D), `carousel.js`
(carrusel de la carta), `community.js` (chat y foro: datos y validaciones), `chatroom.js`
(sala de chat de la comunidad), `foro.js` (página del foro), `reto.js`, `perfil.js`, `biblioteca.js`, `noticias.js`, `caja.js`, `qr.js`.

## Configuración de Firebase
`firebase.json` y `.firebaserc` (para publicar), `firebase/firestore.rules` (reglas de seguridad),
`firebase/firestore.indexes.json`.
