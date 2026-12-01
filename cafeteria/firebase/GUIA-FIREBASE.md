# Subir la web de Contexto a Firebase

Con esta guía tendrás **todo en Firebase**:

- **Firebase Hosting**: la web publicada en una dirección como `https://contexto-cafe.web.app`.
- **Authentication**: las cuentas (correo y contraseña, o Google).
- **Cloud Firestore**: la base de datos con perfiles, sellos, premios y lecturas.

Todo cabe en el **plan gratuito (Spark)**. No necesitas tarjeta.
Tiempo aproximado: 30 minutos la primera vez.

---

## Parte A — Crear y configurar el proyecto (en el navegador)

### 1. Crear el proyecto

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google.
2. **Crear un proyecto** → ponle un nombre (por ejemplo `contexto-cafe`).
3. Google Analytics: puedes desactivarlo → **Crear proyecto**.
4. Anota el **ID del proyecto**: aparece debajo del nombre (por ejemplo `contexto-cafe` o `contexto-cafe-1a2b3`).

### 2. Activar el inicio de sesión

1. Menú izquierdo → **Compilación → Authentication** → **Comenzar**.
2. Pestaña **Método de acceso**:
   - **Correo electrónico/contraseña** → Habilitar → Guardar.
   - **Google** → Habilitar → elige tu correo de asistencia → Guardar.
3. Las direcciones de Firebase Hosting (`.web.app` y `.firebaseapp.com`) ya vienen
   autorizadas. Si además publicas en otro dominio (por ejemplo `diegog-12.github.io`),
   agrégalo en **Configuración → Dominios autorizados**.

### 3. Crear la base de datos

1. Menú izquierdo → **Compilación → Firestore Database** → **Crear base de datos**.
2. Ubicación: `southamerica-west1 (Santiago)`, la más cercana a Perú. **No se puede cambiar después.**
3. Elige **modo de producción** → Crear.

(Las reglas de seguridad se suben solas en la Parte C.)

### 4. Conectar la web con tu proyecto

1. Engranaje (arriba a la izquierda) → **Configuración del proyecto**.
2. En **Tus apps**, toca **`</>`** (Web) → ponle un nombre (`web`) →
   marca **"Configurar Firebase Hosting"** → **Registrar app**.
3. Copia el bloque `const firebaseConfig = { ... }` (solo lo que va entre llaves).
4. En la carpeta de la web, abre **`firebase-config.js`** y cambia
   `const FIREBASE_CONFIG = null;` por tu configuración:

```js
const FIREBASE_CONFIG = {
    apiKey: "AIza...",
    authDomain: "contexto-cafe.firebaseapp.com",
    projectId: "contexto-cafe",
    storageBucket: "contexto-cafe.firebasestorage.app",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abc123",
};
```

5. Abre **`.firebaserc`** (es un archivo oculto: en Windows activa
   *Vista → Elementos ocultos*) y reemplaza `PEGA-AQUI-EL-ID-DE-TU-PROYECTO`
   por el ID del paso 1.

> Estos datos **no son secretos**: es normal que estén en la web. La seguridad
> la dan las reglas de Firestore.

---

## Parte B — Preparar tu computadora (una sola vez)

1. Instala **Node.js** (versión LTS) desde <https://nodejs.org>. Acepta todo por defecto.
2. Abre una terminal:
   - **Windows**: menú inicio → escribe `cmd` → **Símbolo del sistema**.
   - **Mac**: abre la app **Terminal**.
3. Instala las herramientas de Firebase:

```bash
npm install -g firebase-tools
```

   (En Mac, si da error de permisos, usa `sudo npm install -g firebase-tools`.)

4. Inicia sesión con la misma cuenta de Google del proyecto:

```bash
firebase login
```

   Se abrirá el navegador para que des permiso.

---

## Parte C — Subir la web y las reglas

1. En la terminal, entra a la carpeta de la web (la que tiene `index.html` y `firebase.json`).
   Lo más fácil es escribir `cd ` (con un espacio) y arrastrar la carpeta a la terminal:

```bash
cd ruta/a/la/carpeta/cafeteria
```

2. Sube todo (la web y las reglas de seguridad):

```bash
firebase deploy
```

3. Al terminar verás algo como:

```
✔  Deploy complete!
Hosting URL: https://contexto-cafe.web.app
```

¡Esa es la dirección de tu web! Ábrela en el celular para probar.

**Cada vez que cambies algo** (precios, fotos, preguntas…), guarda los archivos y vuelve a ejecutar `firebase deploy`.

Si solo cambiaste las reglas: `firebase deploy --only firestore:rules`.
Si solo cambiaste la web: `firebase deploy --only hosting`.

---

## Parte D — Después de publicar

### Imprimir los QR

Abre **`https://TU-PROYECTO.web.app/qr.html`** (tu dirección real) e imprime desde ahí,
para que los QR apunten a tu web publicada.

### Autorizar al personal de caja

1. La persona de caja crea su cuenta normal en la web (Mi perfil → Crear cuenta).
2. Abre `caja.html`. Verá "Sin permiso de caja" y un **identificador**. Te lo pasa.
3. En Firebase Console → **Firestore Database** → **Iniciar colección**:
   - ID de la colección: `staff`
   - ID del documento: pega el identificador
   - Campo `rol` (texto) = `caja` → Guardar.
4. La persona recarga `caja.html` y ya puede validar premios.

Para quitarle el permiso, borra su documento de `staff`.

### Chat de la comunidad y foro

- La primera vez que ejecutas `firebase deploy`, Firebase crea los **índices** del foro y del chat.
  Tardan unos minutos: mientras tanto, esas secciones muestran
  "Estamos preparando el foro y el chat…". Puedes ver el avance en
  Firestore Database → pestaña **Índices**.
- El **personal de caja** (colección `staff`) es también el equipo de moderación:
  sus mensajes llevan la insignia **Contexto** y ve los botones **Ocultar** y la cantidad
  de **reportes** de cada mensaje o publicación.
- Cada persona puede borrar sus propios mensajes, publicaciones y comentarios.
- Límites contra spam (los aplica el servidor): 1 mensaje de chat cada 3 segundos,
  1 publicación por minuto y 1 comentario cada 10 segundos por cuenta.
- Revisa el foro y el chat con frecuencia, sobre todo al inicio. Lo que se publica
  ahí es visible para todos y eres responsable de moderarlo.

### Comprobar que todo funciona

- En **Mi perfil** aparece **Continuar con Google** y el registro pide correo.
- Crea una cuenta, responde un reto y gana tu sello.
- En Firestore verás `users/<tu id>/stamps/<día>`; en Authentication, tu cuenta.

---

## Problemas frecuentes

| Problema | Solución |
|---|---|
| `firebase: command not found` / `"firebase" no se reconoce` | Cierra y abre la terminal después de instalar. Si sigue, reinstala con `npm install -g firebase-tools`. |
| `Error: Invalid project selection` | Revisa que el ID en `.firebaserc` sea exactamente el de tu proyecto. |
| `Error: ... Cloud Firestore API has not been used` | Crea la base de datos (Parte A, paso 3) y vuelve a ejecutar `firebase deploy`. |
| "Continuar con Google" no hace nada | Activa Google en Authentication (Parte A, paso 2) y revisa los dominios autorizados. |
| La web sigue en "modo de prueba" | Falta pegar la configuración en `firebase-config.js` (Parte A, paso 4) y volver a subir. |
| Cambié algo y no se ve | Ejecuta `firebase deploy` de nuevo y recarga con Ctrl+F5 (o borra la caché del navegador). |

---

## Lo que queda protegido y lo que no

Protegido por el servidor:

- Un solo sello por cuenta y por día (hora de Perú, según el servidor).
- No se pueden crear sellos de otros días, ni borrarlos o editarlos.
- Los premios solo se crean con 8 sellos reales; cada sello sirve para un solo premio
  y solo el personal autorizado puede marcarlos como entregados (una vez).
- Nadie puede ver ni cambiar los datos de otra persona. Los usuarios son únicos.
- En el chat y el foro nadie puede publicar con el nombre de otro, fingir la insignia
  del personal, inflar los "me gusta" o los reportes, ni saltarse los límites de frecuencia.
  Solo el personal puede ocultar lo que publican otras personas.
- Las contraseñas las guarda Google (con recuperación por correo).

No protegido todavía:

- **Si la respuesta del reto fue correcta** lo decide el navegador. Alguien con
  conocimientos técnicos podría reclamar su sello del día sin acertar (solo uno
  por día). Cerrarlo requiere Cloud Functions (plan Blaze, de pago por uso).

> Si cambias la cantidad de sellos de la cartilla en `config.js`, hay que ajustar
> también `firebase/firestore.rules`, que están hechas para 8.
