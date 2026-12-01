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

    // Pregunta: cambia cada día y con cada intento; evita repetir la anterior
    function pickQuestion() {
        const seed = [...(CTX.today() + (product ? product.id : ""))].reduce((a, c) => a + c.charCodeAt(0), 0);
        const idx = (seed + CTX.attemptsToday() * 5) % QUESTIONS.length;
        return QUESTIONS[idx];
    }

    let q = null;
    let answered = false;

    function showQuestion() {
        answered = false;
        $("retoQuestion").classList.remove("answered");
        $("retoResult").hidden = true;
        $("retoStamp").className = "stamp";
        const left = CTX.attemptsLeft();
        if (left <= 0) {
            $("retoQuestion").hidden = true;
            $("retoOut").hidden = false;
            return;
        }
        $("retoQuestion").hidden = false;
        $("retoOut").hidden = true;
        q = pickQuestion();
        $("retoClaim").textContent = `“${q.claim}”`;
        $("retoClaim").classList.remove("swap"); void $("retoClaim").offsetWidth; $("retoClaim").classList.add("swap");
        $("retoAttempts").textContent = `${left} intento${left === 1 ? "" : "s"} hoy`;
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
        CTX.useAttempt();
        document.querySelectorAll("[data-answer]").forEach((b) => { b.disabled = true; b.classList.toggle("chosen", b === btn); });

        const stamp = $("retoStamp");
        stamp.textContent = q.answer ? "Verdadero" : "Falso";
        stamp.className = `stamp ${q.answer ? "is-true" : "is-false"}`;
        void stamp.offsetWidth;
        stamp.classList.add("show");

        const res = await CTX.recordAnswer(q, correct);
        $("retoVerdict").textContent = correct ? "¡Buen criterio! Acertaste." : "Esta vez no. Así se verifica:";
        $("retoVerdict").className = `reto-verdict ${correct ? "ok" : "ko"}`;
        $("retoExplain").textContent = q.explain;

        const next = $("retoNext");
        const left = CTX.attemptsLeft();
        next.hidden = correct || left <= 0;
        next.textContent = `Intentar otra pregunta (${left} restante${left === 1 ? "" : "s"})`;

        const note = $("stampNote");
        if (correct) {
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
            note.textContent = left > 0 ? "Usa el buscador de abajo para verificar y vuelve a intentarlo." : "Se acabaron tus intentos de hoy. Vuelve mañana por un nuevo reto.";
        }
        $("retoResult").hidden = false;
        CTX.renderCard($("cartilla"), { animateLast: !!res.stamped });
        $("factSearch").value = q.search;
        renderFacts(q.search);
        $("retoResult").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));

    $("retoNext").addEventListener("click", showQuestion);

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

    CTX.ready.then(() => { CTX.renderCard($("cartilla")); showQuestion(); });
})();
