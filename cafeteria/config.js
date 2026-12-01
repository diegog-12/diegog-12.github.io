/* =========================================================
   Contexto — DATOS DEL NEGOCIO
   Cambia aquí tus datos reales; toda la web los toma de este archivo.
   ========================================================= */

const SITE = {
    // Número de WhatsApp que recibe los pedidos: código de país + número, sin espacios ni "+".
    // ⚠️ Reemplázalo por tu número real antes de publicar.
    whatsapp: "51987654321",
    phoneDisplay: "+51 987 654 321",

    // Ubicación que ve el cliente (sé específico: pabellón, piso, referencia).
    address: "Campus Universitario",
    addressDetail: "",

    // Lo que escribirías en Google Maps para encontrar la cafetería.
    // Si lo dejas vacío, no se muestra el mapa ni el botón "Cómo llegar".
    mapsQuery: "",

    // Usuario de Instagram sin "@". Vacío = no se muestra.
    instagram: "",

    // Datos del responsable para el aviso de privacidad (Ley N.° 29733).
    // ⚠️ Complétalos con los datos reales de tu negocio.
    legal: {
        owner: "",   // razón social o nombre del titular, ej. "Contexto Café S.A.C."
        ruc: "",     // ej. "20123456789"
        email: "",   // correo para consultas y solicitudes de privacidad
    },

    // Cartilla de sellos: cuántos sellos se necesitan y qué se gana al completarla.
    // ⚠️ Decide tú el premio real; este es solo un ejemplo.
    // ⚠️ Con Firebase, las reglas de firebase/firestore.rules exigen 8 sellos:
    //    si cambias "stamps", también hay que ajustar esas reglas.
    loyalty: {
        stamps: 8,
        reward: "1 café de la casa gratis",
    },

    // Cuántas preguntas puede intentar una persona por día si se equivoca.
    quizAttemptsPerDay: 3,

    hours: [
        { days: "Lunes a sábado", time: "8:00 a. m. – 9:30 p. m." },
        { days: "Domingo", time: "Cerrado" },
    ],
};
