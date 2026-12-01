/* =========================================================
   Contexto — CONTENIDO EDITABLE
   Preguntas del reto, noticias y libros de la biblioteca.
   Puedes cambiar, quitar o agregar elementos libremente.
   ========================================================= */

/* ---------- Preguntas del reto QR ----------
   answer: true = la afirmación es verdadera, false = es falsa.
   search: palabras sugeridas para que la persona lo verifique por su cuenta. */
const QUESTIONS = [
    { id: "q1", claim: "El grano de café es la semilla de un fruto rojo llamado cereza de café.", answer: true,
      explain: "Cada cereza de café guarda normalmente dos semillas, que se secan y se tuestan para obtener el grano que conoces.",
      search: "cereza de café semilla" },
    { id: "q2", claim: "Los seres humanos usamos solo el 10% de nuestro cerebro.", answer: false,
      explain: "Es un mito. Los estudios de neuroimagen muestran actividad en prácticamente todas las zonas del cerebro a lo largo del día.",
      search: "mito 10% del cerebro" },
    { id: "q3", claim: "Una noticia con miles de “me gusta” y compartidos es más confiable.", answer: false,
      explain: "La popularidad no prueba nada. Revisa quién la publica, la fecha y si otros medios serios la confirman.",
      search: "cómo verificar una noticia viral" },
    { id: "q4", claim: "Si un titular te indigna mucho, conviene compartirlo rápido para avisar a todos.", answer: false,
      explain: "Los titulares que provocan emociones fuertes son el formato favorito de la desinformación. Pausa, lee completo y verifica antes de compartir.",
      search: "titulares sensacionalistas desinformación" },
    { id: "q5", claim: "La Gran Muralla China se puede ver a simple vista desde la Luna.", answer: false,
      explain: "Es falso: es muy angosta para verse desde esa distancia. Ni siquiera desde la órbita baja es fácil distinguirla sin ayuda.",
      search: "Gran Muralla China se ve desde la Luna" },
    { id: "q6", claim: "Una foto puede ser real y aun así engañar si se muestra fuera de su contexto.", answer: true,
      explain: "Es una de las trampas más comunes: una imagen auténtica de otro lugar o de otro año presentada como si fuera de hoy.",
      search: "fotos fuera de contexto desinformación" },
    { id: "q7", claim: "Un rayo nunca cae dos veces en el mismo lugar.", answer: false,
      explain: "Falso. Los lugares altos, como torres y edificios, reciben rayos muchas veces cada año.",
      search: "rayo cae dos veces en el mismo lugar" },
    { id: "q8", claim: "La búsqueda inversa de imágenes ayuda a encontrar el origen de una foto.", answer: true,
      explain: "Herramientas como Google Lens o TinEye muestran dónde apareció antes una imagen, lo que ayuda a descubrir si es vieja o está manipulada.",
      search: "búsqueda inversa de imágenes cómo hacerla" },
    { id: "q9", claim: "Machu Picchu fue declarado Patrimonio de la Humanidad por la UNESCO.", answer: true,
      explain: "Sí. Fue inscrito en la lista de Patrimonio Mundial de la UNESCO en 1983.",
      search: "Machu Picchu patrimonio UNESCO 1983" },
    { id: "q10", claim: "Los camellos guardan agua en sus jorobas.", answer: false,
      explain: "Las jorobas almacenan grasa, no agua. Esa reserva les da energía cuando escasea la comida.",
      search: "jorobas de camello grasa o agua" },
    { id: "q11", claim: "Si una noticia no tiene autor ni fecha, conviene dudar antes de compartirla.", answer: true,
      explain: "Saber quién escribe y cuándo es básico para evaluar si una información es confiable y si sigue vigente.",
      search: "señales de una noticia falsa" },
    { id: "q12", claim: "Las vacunas causan autismo.", answer: false,
      explain: "Falso. Grandes estudios con millones de niños no encontraron relación. El estudio que lo afirmó fue retirado por fraude.",
      search: "vacunas autismo estudios" },
];

/* ---------- Noticias ----------
   tag: "verificado" | "falso" | "consejo" | "contexto" */
const NEWS = [
    { id: "n1", tag: "consejo", title: "Tres preguntas antes de compartir cualquier cosa",
      summary: "¿Quién lo dice? ¿Cuándo se publicó? ¿Quién más lo confirma? Si no puedes responder las tres, mejor no compartas todavía.",
      body: "La mayoría de contenidos engañosos no resisten estas tres preguntas. Busca el nombre del autor o del medio, revisa la fecha (muchas noticias viejas vuelven a circular) y comprueba si medios distintos cuentan lo mismo." },
    { id: "n2", tag: "falso", title: "No, la Gran Muralla China no se ve desde la Luna",
      summary: "Es uno de los mitos más repetidos en libros y redes, pero la muralla es demasiado angosta para distinguirse a esa distancia.",
      body: "Astronautas que estuvieron en órbita han explicado que incluso desde allí es muy difícil verla sin ayuda. Desde la Luna, a unos 384 000 km, es imposible." },
    { id: "n3", tag: "verificado", title: "Machu Picchu es Patrimonio de la Humanidad desde 1983",
      summary: "La UNESCO inscribió el Santuario Histórico de Machu Picchu en su lista de Patrimonio Mundial en 1983.",
      body: "Es uno de los sitios peruanos más reconocidos del mundo y su protección depende de reglas de visita y conservación." },
    { id: "n4", tag: "consejo", title: "Cómo saber de dónde viene una foto",
      summary: "Con una búsqueda inversa de imágenes puedes ver si una foto ya circulaba antes y en qué contexto.",
      body: "En el celular, abre Google Lens y elige la imagen; en computadora, prueba TinEye o la búsqueda por imagen de Google. Si la foto aparece años atrás o en otro país, desconfía del mensaje que la acompaña." },
    { id: "n5", tag: "falso", title: "El mito de que usamos solo el 10% del cerebro",
      summary: "Aparece en películas y anuncios, pero la neurociencia muestra que usamos todo el cerebro.",
      body: "Distintas zonas se activan según lo que hacemos, y a lo largo del día prácticamente todas trabajan. No hay un 90% “dormido” esperando ser desbloqueado." },
    { id: "n6", tag: "contexto", title: "Así funciona tu cartilla de sellos",
      summary: "Escanea el QR de tu producto, acierta la pregunta y gana un sello. Puedes sumar uno por día.",
      body: "Inicia sesión para guardar tus sellos y ver tu avance en tu perfil. Cuando completes la cartilla, muéstrala en caja para canjear tu premio." },
    { id: "n7", tag: "consejo", title: "Cuidado con los titulares que te indignan",
      summary: "Las publicaciones que provocan rabia o miedo se comparten más rápido, y por eso la desinformación las usa.",
      body: "Si un titular te hace sentir una emoción muy fuerte, es la señal para detenerte, leer el contenido completo y buscar otras fuentes antes de reenviarlo." },
];

/* ---------- Biblioteca virtual ----------
   ⚠️ Reemplaza esta lista por los libros que de verdad tiene la minibiblioteca.
   pages: número aproximado; cada lector puede ajustarlo a su edición.
   read: enlace para leerlo gratis y de forma legal (solo obras de dominio público).
   genre: categoría para los filtros. */
const BOOKS = [
    { id: "b1", title: "Tradiciones peruanas", author: "Ricardo Palma", pages: 300, color: "#C24E16", genre: "Perú",
      read: "https://es.wikisource.org/wiki/Tradiciones_peruanas",
      about: "Relatos breves y llenos de humor sobre la Lima virreinal y republicana, mezcla de historia y leyenda." },
    { id: "b2", title: "Los ríos profundos", author: "José María Arguedas", pages: 260, color: "#1D5457", genre: "Perú",
      about: "Un adolescente entre el mundo andino y el mundo criollo: una de las grandes novelas peruanas." },
    { id: "b3", title: "Los heraldos negros", author: "César Vallejo", pages: 110, color: "#24160F", genre: "Poesía",
      read: "https://es.wikisource.org/wiki/Los_heraldos_negros",
      about: "El primer poemario de Vallejo (1918), que abre con el célebre “Hay golpes en la vida, tan fuertes… ¡Yo no sé!”." },
    { id: "b4", title: "1984", author: "George Orwell", pages: 326, color: "#A23B5C", genre: "Desinformación",
      about: "Una sociedad vigilada donde el gobierno reescribe la verdad. Ideal para pensar en la manipulación de la información." },
    { id: "b5", title: "Fahrenheit 451", author: "Ray Bradbury", pages: 190, color: "#E87A14", genre: "Desinformación",
      about: "Un futuro en el que los libros están prohibidos y se queman. Un clásico sobre el valor de leer y pensar." },
    { id: "b6", title: "El principito", author: "Antoine de Saint-Exupéry", pages: 96, color: "#2E4766", genre: "Clásicos",
      about: "Un piloto perdido en el desierto conoce a un pequeño príncipe. Breve, para leer en una tarde de café." },
    { id: "b7", title: "Cien años de soledad", author: "Gabriel García Márquez", pages: 471, color: "#4E6B3A", genre: "Clásicos",
      about: "La historia de la familia Buendía en Macondo, cumbre del realismo mágico." },
    { id: "b8", title: "Don Quijote de la Mancha", author: "Miguel de Cervantes", pages: 1100, color: "#8C4F12", genre: "Clásicos",
      read: "https://es.wikisource.org/wiki/El_ingenioso_hidalgo_Don_Quijote_de_la_Mancha",
      about: "El caballero que confundía molinos con gigantes: la novela que cuestiona cómo distinguimos lo real de lo imaginado." },
];
