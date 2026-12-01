/* =========================================================
   Contexto — página del reto (a la que lleva el QR)
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    const product = (typeof PRODUCTS !== "undefined" ? PRODUCTS : []).find((p) => String(p.id) === params.get("p"));

    if (product) {
        $("retoProduct").hidden = false;
        $("retoProduct").innerHTML = `${productArt(product, "reto-product-art")}<span>Reto de tu <strong>${CTX.esc(product.name)}</strong></span>`;
    }

    /* ---------- preguntas al azar, sin repetir ----------
       Cada persona recorre el banco completo en orden aleatorio antes de
       volver a ver una pregunta. La pregunta en pantalla queda fija hasta
       responderla (recargar la página no la cambia). */
    const who = () => (CTX.current()?.uid || "invitado");
    const seenKey = () => `ctx_seen_q_${who()}`;
    const currentKey = () => `ctx_current_q_${who()}`;
    const readLS = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
    const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
    const randomInt = (n) => {
        if (window.crypto?.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0] % n;
        return Math.floor(Math.random() * n);
    };

    function pickQuestion() {
        const cur = readLS(currentKey(), null);
        const pinned = cur && QUESTIONS.find((x) => x.id === cur.id);
        if (pinned) return pinned;
        let seen = readLS(seenKey(), []);
        let pool = QUESTIONS.filter((x) => !seen.includes(x.id));
        if (!pool.length) { seen = []; writeLS(seenKey(), seen); pool = QUESTIONS.slice(); }
        const pick = pool[randomInt(pool.length)];
        writeLS(currentKey(), { id: pick.id });
        return pick;
    }
    function markSeen(id) {
        const seen = readLS(seenKey(), []);
        if (!seen.includes(id)) seen.push(id);
        writeLS(seenKey(), seen);
        try { localStorage.removeItem(currentKey()); } catch { /* sin almacenamiento */ }
    }
    const seenCount = () => readLS(seenKey(), []).length;

    // Modo práctica: después de ganar el sello del día o de usar los intentos
    let practice = false;
    const wonToday = () => CTX.stampedToday() || sessionStorage.getItem("ctx_pending_stamp") === CTX.today();
    const isPractice = () => practice || CTX.attemptsLeft() <= 0 || wonToday();

    let q = null;
    let answered = false;
    let mode = "reto";

    function showQuestion() {
        answered = false;
        $("retoQuestion").classList.remove("answered");
        $("retoResult").hidden = true;
        $("retoStamp").className = "stamp";
        const left = CTX.attemptsLeft();
        if (left <= 0 && !practice) {
            $("retoQuestion").hidden = true;
            $("retoOut").hidden = false;
            return;
        }
        mode = isPractice() ? "practica" : "reto";
        $("retoQuestion").hidden = false;
        $("retoOut").hidden = true;
        $("retoQuestion").classList.toggle("is-practice", mode === "practica");
        q = pickQuestion();
        $("retoClaim").textContent = `“${q.claim}”`;
        $("retoClaim").classList.remove("swap"); void $("retoClaim").offsetWidth; $("retoClaim").classList.add("swap");
        $("retoMode").textContent = mode === "practica" ? "Modo práctica · no suma sellos" : "Reto del día";
        $("retoAttempts").textContent = mode === "practica"
            ? `${Math.min(seenCount() + 1, QUESTIONS.length)} de ${QUESTIONS.length} preguntas`
            : `${left} intento${left === 1 ? "" : "s"} hoy`;
        document.querySelectorAll("[data-answer]").forEach((b) => { b.disabled = false; b.classList.remove("chosen"); });
        $("factSearch").value = "";
        $("factSearch").placeholder = `Ej. ${q.search}`;
        renderFacts("");
    }

    document.querySelectorAll("[data-answer]").forEach((btn) => btn.addEventListener("click", async () => {
        if (answered) return;
        answered = true;
        $("retoQuestion").classList.add("answered");
        const guess = btn.dataset.answer === "true";
        const correct = guess === q.answer;
        markSeen(q.id);
        if (mode === "reto") CTX.useAttempt();
        document.querySelectorAll("[data-answer]").forEach((b) => { b.disabled = true; b.classList.toggle("chosen", b === btn); });

        const stamp = $("retoStamp");
        stamp.textContent = q.answer ? "Verdadero" : "Falso";
        stamp.className = `stamp ${q.answer ? "is-true" : "is-false"}`;
        void stamp.offsetWidth;
        stamp.classList.add("show");

        const res = mode === "reto" ? await CTX.recordAnswer(q, correct) : { stamped: false, practice: true };
        $("retoVerdict").textContent = correct ? "¡Buen criterio! Acertaste." : "Esta vez no. Así se verifica:";
        $("retoVerdict").className = `reto-verdict ${correct ? "ok" : "ko"}`;
        $("retoExplain").textContent = q.explain;

        const next = $("retoNext");
        const left = CTX.attemptsLeft();
        const nextIsPractice = isPractice();
        next.hidden = false;
        next.textContent = nextIsPractice ? "Practicar con otra pregunta" : `Intentar otra pregunta (${left} restante${left === 1 ? "" : "s"})`;

        const note = $("stampNote");
        if (res.practice) {
            note.textContent = correct ? "¡Bien! En modo práctica tus respuestas no suman sellos, pero sí entrenan tu criterio." : "En modo práctica puedes equivocarte sin perder nada. Usa el buscador para verificar.";
        } else if (correct) {
            if (res.needsLogin) {
                note.innerHTML = `Ganaste un sello. <a href="perfil.html?volver=reto">Inicia sesión o crea tu cuenta</a> para guardarlo en tu cartilla.`;
            } else if (res.stamped) {
                note.innerHTML = res.completed
                    ? `<strong>¡Completaste tu cartilla!</strong> Ve a <a href="perfil.html">tu perfil</a> para ver tu premio.`
                    : `<strong>¡Sello ganado!</strong> Llevas ${res.count} de ${CTX.LOYALTY.stamps}.`;
            } else if (res.full) {
                note.innerHTML = `Tu cartilla ya está completa. Canjea tu premio en caja y desde <a href="perfil.html">tu perfil</a> empieza una nueva.`;
            } else if (res.already) {
                note.innerHTML = `Ya ganaste tu sello de hoy. ¡Vuelve mañana por otro!`;
            }
        } else {
            note.textContent = left > 0 ? "Usa el buscador de abajo para verificar y vuelve a intentarlo." : "Se acabaron tus intentos de hoy para ganar sello. Puedes seguir practicando con otras preguntas.";
        }
        $("retoResult").hidden = false;
        CTX.renderCard($("cartilla"), { animateLast: !!res.stamped });
        $("factSearch").value = q.search;
        renderFacts(q.search);
        $("retoResult").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));

    $("retoNext").addEventListener("click", () => { if (isPractice()) practice = true; showQuestion(); });
    $("retoPractice").addEventListener("click", () => { practice = true; showQuestion(); });

    /* ---------- buscador para verificar ---------- */

    const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const FACTS = [
        ...QUESTIONS.map((x) => ({ title: x.claim, verdict: x.answer ? "verificado" : "falso", text: x.explain })),
        ...NEWS.filter((n) => n.tag === "verificado" || n.tag === "falso").map((n) => ({ title: n.title, verdict: n.tag, text: n.summary })),
    ];

    function renderFacts(query) {
        const words = norm(query).split(/\s+/).filter((w) => w.length > 2);
        const box = $("factResults");
        const links = $("factLinks");
        const qEnc = encodeURIComponent(query.trim());
        links.hidden = !query.trim();
        if (query.trim()) {
            $("lnkFactCheck").href = `https://toolbox.google.com/factcheck/explorer/search/${qEnc};hl=es`;
            $("lnkNews").href = `https://news.google.com/search?q=${qEnc}&hl=es-419&gl=PE&ceid=PE:es-419`;
            $("lnkWiki").href = `https://es.wikipedia.org/w/index.php?search=${qEnc}`;
        }
        if (!words.length) { box.innerHTML = ""; return; }
        const hits = FACTS.map((f) => ({ f, score: words.filter((w) => norm(f.title + " " + f.text).includes(w)).length }))
            .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
        box.innerHTML = hits.length
            ? hits.map(({ f }) => `<article class="fact"><span class="fact-tag ${f.verdict}">${f.verdict === "falso" ? "Falso" : "Verificado"}</span><h3>${CTX.esc(f.title)}</h3><p>${CTX.esc(f.text)}</p></article>`).join("")
            : `<p class="fact-empty">No tenemos ese dato verificado todavía. Usa los buscadores de abajo para contrastarlo con otras fuentes.</p>`;
    }

    let t;
    $("factSearch").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => renderFacts(e.target.value), 150); });
    $("factForm").addEventListener("submit", (e) => {
        e.preventDefault();
        renderFacts($("factSearch").value);
        if ($("factSearch").value.trim()) window.open($("lnkFactCheck").href, "_blank", "noopener");
    });

    $("bankSize").textContent = QUESTIONS.length;
    CTX.ready.then(() => { CTX.renderCard($("cartilla")); showQuestion(); });
})();
