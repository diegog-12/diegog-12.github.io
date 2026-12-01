/* =========================================================
   Contexto — noticias y datos verificados
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const esc = CTX.esc;
    const LABEL = { verificado: "Verificado", falso: "Falso", consejo: "Consejo", contexto: "Contexto" };
    let filter = "todas";
    let query = "";
    const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

    function render() {
        const q = norm(query.trim());
        const items = NEWS.filter((n) => (filter === "todas" || n.tag === filter) && (!q || norm(`${n.title} ${n.summary} ${n.body}`).includes(q)));
        $("newsList").innerHTML = items.length ? items.map((n, i) => `
            <article class="news-card t-${n.tag}" style="--i:${i}">
                <span class="news-tag">${LABEL[n.tag]}</span>
                <h2>${esc(n.title)}</h2>
                <p>${esc(n.summary)}</p>
                <details>
                    <summary>Leer más</summary>
                    <p>${esc(n.body)}</p>
                </details>
                <div class="news-actions">
                    <button type="button" class="news-share" data-share="${n.id}">Compartir</button>
                </div>
            </article>`).join("")
            : `<p class="muted news-empty">No encontramos noticias con ese filtro.</p>`;
    }

    document.querySelectorAll("[data-news-filter]").forEach((b) => b.addEventListener("click", () => {
        filter = b.dataset.newsFilter;
        document.querySelectorAll("[data-news-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        render();
    }));
    $("newsSearch").addEventListener("input", (e) => { query = e.target.value; render(); });

    $("newsList").addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-share]");
        if (!btn) return;
        const n = NEWS.find((x) => x.id === btn.dataset.share);
        const text = `${n.title} — ${n.summary}`;
        try {
            if (navigator.share) await navigator.share({ title: n.title, text, url: location.href });
            else { await navigator.clipboard.writeText(`${text} ${location.href}`); btn.textContent = "¡Copiado!"; setTimeout(() => (btn.textContent = "Compartir"), 1500); }
        } catch { /* cancelado */ }
    });

    render();
})();
