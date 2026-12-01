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

No protegido todavía:

- **Si la respuesta fue correcta** lo decide el navegador. Alguien con
  conocimientos técnicos podría reclamar su sello del día sin acertar
  (pero solo uno por día). Para cerrarlo hace falta revisar las respuestas
  en el servidor con Cloud Functions, que requiere el plan Blaze (de pago
  por uso, con cuota gratuita).
- **El código del premio** lo genera el celular del cliente. Para validarlo
  en caja haría falta una pantalla para el personal.
