# Conectar Firebase a la web de Contexto

Con Firebase las cuentas quedan protegidas por Google, funcionan en cualquier
dispositivo y el **servidor** solo acepta **un sello por día por cuenta**.
El plan gratuito (Spark) alcanza de sobra para una cafetería.

Toma unos 10 minutos.

## 1. Crear el proyecto

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google.
2. **Crear un proyecto** → ponle un nombre (por ejemplo `contexto-cafe`).
3. Google Analytics: puedes desactivarlo. → **Crear proyecto**.

## 2. Activar el inicio de sesión

1. Menú izquierdo → **Compilación → Authentication** → **Comenzar**.
2. Pestaña **Método de acceso**:
   - **Correo electrónico/contraseña** → Habilitar → Guardar.
   - **Google** → Habilitar → elige tu correo de asistencia → Guardar.
3. Pestaña **Configuración → Dominios autorizados** → **Agregar dominio** →
   escribe `diegog-12.github.io` (o el dominio donde publiques la web).

## 3. Crear la base de datos

1. Menú izquierdo → **Compilación → Firestore Database** → **Crear base de datos**.
2. Ubicación: `southamerica-west1 (Santiago)`, la más cercana a Perú.
3. Elige **modo de producción** → Crear.
4. Pestaña **Reglas** → borra todo lo que aparece, pega el contenido del
   archivo `firestore.rules` (está en esta misma carpeta) → **Publicar**.

> Sin este paso la seguridad no funciona: las reglas son las que impiden
> sellar dos veces el mismo día, sellar días pasados o ver datos de otros.

## 4. Conectar la web

1. Ícono de engranaje (arriba a la izquierda) → **Configuración del proyecto**.
2. Abajo, en **Tus apps**, toca el ícono **`</>`** (Web).
3. Ponle un nombre (por ejemplo `web`). No marques Firebase Hosting. → **Registrar app**.
4. Verás un bloque `const firebaseConfig = { ... }`. Copia solo lo que va entre llaves.
5. Abre `firebase-config.js` (en la carpeta principal de la web) y cambia
   `const FIREBASE_CONFIG = null;` por tu configuración, así:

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

Estos datos **no son secretos**: es normal que estén en la web. La seguridad
la dan las reglas del paso 3.

6. Sube los cambios a GitHub. ¡Listo!

## 5. Autorizar al personal de caja

La pantalla `caja.html` sirve para validar y entregar los premios de la cartilla.
Solo pueden usarla las cuentas que tú autorices:

1. La persona de caja crea su cuenta normal en la web (Mi perfil → Crear cuenta).
2. Abre `caja.html`. Verá "Sin permiso de caja" y un **identificador** (una
   cadena larga de letras y números). Te lo pasa.
3. En Firebase Console → **Firestore Database** → **Iniciar colección**:
   - ID de la colección: `staff`
   - ID del documento: pega el identificador
   - Agrega un campo `rol` (texto) con el valor `caja` → Guardar.
4. La persona recarga `caja.html` y ya puede validar premios.

Para quitarle el permiso, borra su documento de la colección `staff`.

Cómo se usa en caja:

- El cliente abre **Mi perfil** y muestra el QR (o el código de 6 caracteres) de su cartilla completa.
- En caja se toca **Escanear QR del cliente** o se escribe el código → **Verificar**.
- Si sale **Premio válido**, se entrega el premio y se toca **Entregar premio y marcarlo como usado**.
- Si el código ya se usó, la pantalla lo indica con la fecha en que se entregó.
- La cartilla del cliente se reinicia sola.

## Cómo comprobar que funciona

- En **Mi perfil** aparece el botón **Continuar con Google** y el registro pide correo.
- Crea una cuenta, responde un reto y gana tu sello.
- En Firebase Console → Firestore verás `users/<tu id>/stamps/<día>`.
- En Authentication → Usuarios verás tu cuenta.

## Lo que queda protegido y lo que no

Protegido por el servidor:

- Un solo sello por cuenta y por día (hora de Perú, según el reloj del servidor).
- No se pueden crear sellos de días pasados o futuros, ni borrarlos o editarlos.
- Nadie puede leer ni modificar los datos de otra persona.
- Los nombres de usuario son únicos.
- Las contraseñas las guarda Google (con recuperación por correo).
- Los premios: el servidor solo los crea si existen los 8 sellos, cada sello
  sirve para un solo premio y solo el personal autorizado puede marcarlos como
  entregados (una sola vez).

> Si cambias la cantidad de sellos de la cartilla (en `config.js`), avísale a
> quien mantenga la web: las reglas de `firestore.rules` están hechas para 8.

No protegido todavía:

- **Si la respuesta fue correcta** lo decide el navegador. Alguien con
  conocimientos técnicos podría reclamar su sello del día sin acertar
  (pero solo uno por día). Para cerrarlo hace falta revisar las respuestas
  en el servidor con Cloud Functions, que requiere el plan Blaze (de pago
  por uso, con cuota gratuita).
