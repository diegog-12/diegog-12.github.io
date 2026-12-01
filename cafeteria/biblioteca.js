/* =========================================================
   Contexto — biblioteca virtual
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const esc = CTX.esc;
    const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    let filter = "todos";
    let query = "";

    const genres = [...new Set(BOOKS.map((b) => b.genre).filter(Boolean))];
    $("libFilters").insertAdjacentHTML("beforeend", genres.map((g) => `<button type="button" class="chip" data-lib-filter="g:${esc(g)}" aria-pressed="false">${esc(g)}</button>`).join(""));

    $("libCount").textContent = BOOKS.length;
    $("libFree").textContent = BOOKS.filter((b) => b.read).length;

    function cover(b, cls = "book-cover") {
        return `<span class="${cls}" style="--bc:${b.color || "#1D5457"}"><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span>`;
    }

    function renderNow() {
        const box = $("libNow");
        const me = CTX.current();
        if (!me) {
            box.innerHTML = `<div class="lib-now-empty"><p><strong>Lleva la cuenta de lo que lees.</strong> Inicia sesión para registrar en qué página vas y ver tu avance en tu perfil.</p><a class="btn btn-primary" href="perfil.html?volver=biblioteca">Iniciar sesión</a></div>`;
            return;
        }
        const r = CTX.data().reading;
        if (!r) {
            box.innerHTML = `<div class="lib-now-empty"><p><strong>${esc(me.name.split(" ")[0])}, aún no eliges un libro.</strong> Toca “Empezar a leer” en cualquiera de abajo.</p></div>`;
            return;
        }
        const pct = Math.round((r.page / r.total) * 100);
        box.innerHTML = `
            <div class="lib-now-card">
                ${cover(r, "book-cover")}
                <div class="lib-now-info">
                    <p class="reading-label">Estás leyendo</p>
                    <h2>${esc(r.title)}</h2>
                    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Avance de lectura"><span style="width:${pct}%"></span></div>
                    <p class="progress-text"><strong>${pct}%</strong> · página ${r.page} de ${r.total}</p>
                </div>
                <form class="page-form" id="libPageForm">
                    <label>Voy en la página <input type="number" id="libPage" min="0" max="${r.total}" value="${r.page}" inputmode="numeric"></label>
                    <button type="submit" class="btn btn-primary">Guardar</button>
                </form>
            </div>`;
        $("libPageForm").addEventListener("submit", (e) => {
            e.preventDefault();
            CTX.updatePage($("libPage").value, r.total);
            render();
        });
    }

    function renderGrid() {
        const me = CTX.current();
        const d = me ? CTX.data() : null;
        const finished = new Set((d?.finished || []).map((f) => f.id));
        const q = norm(query.trim());
        const list = BOOKS.filter((b) => {
            if (filter === "online" && !b.read) return false;
            if (filter.startsWith("g:") && b.genre !== filter.slice(2)) return false;
            return !q || norm(`${b.title} ${b.author} ${b.genre} ${b.about}`).includes(q);
        });
        $("libGrid").innerHTML = list.length ? list.map((b, i) => {
            const reading = d?.reading?.id === b.id;
            const pct = reading ? Math.round((d.reading.page / d.reading.total) * 100) : finished.has(b.id) ? 100 : 0;
            return `<article class="lib-card" style="--i:${i}">
                ${cover(b, "book-cover book-cover-lg")}
                <div class="lib-card-body">
                    <p class="lib-genre">${esc(b.genre || "")}</p>
                    <h2>${esc(b.title)}</h2>
                    <p class="lib-author">${esc(b.author)} · ~${b.pages} págs.</p>
                    <p class="lib-about">${esc(b.about || "")}</p>
                    <div class="lib-tags">
                        ${b.read ? `<span class="lib-tag free">Gratis en línea</span>` : ""}
                        <span class="lib-tag">En la minibiblioteca</span>
                        ${finished.has(b.id) ? `<span class="lib-tag done">Leído ✓</span>` : ""}
                    </div>
                    ${pct > 0 && pct < 100 ? `<div class="progress progress-sm"><span style="width:${pct}%"></span></div>` : ""}
                    <div class="lib-actions">
                        ${b.read ? `<a class="btn btn-primary" href="${esc(b.read)}" target="_blank" rel="noopener">Leer en línea</a>` : ""}
                        ${reading
                            ? `<span class="lib-tag on">Leyendo ahora · ${pct}%</span>`
                            : `<button type="button" class="btn btn-secondary" data-start="${b.id}">Empezar a leer</button>`}
                    </div>
                </div>
            </article>`;
        }).join("") : `<p class="muted">No encontramos libros con ese filtro.</p>`;
    }

    function render() { renderNow(); renderGrid(); }

    $("libGrid").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-start]");
        if (!btn) return;
        if (!CTX.current()) { location.href = "perfil.html?volver=biblioteca"; return; }
        const book = BOOKS.find((b) => b.id === btn.dataset.start);
        const d = CTX.data();
        if (d.reading && d.reading.page < d.reading.total && !confirm(`¿Cambiar “${d.reading.title}” por “${book.title}”?`)) return;
        CTX.setReading(book);
        render();
        $("libNow").scrollIntoView({ behavior: "smooth", block: "center" });
    });

    $("libFilters").addEventListener("click", (e) => {
        const b = e.target.closest("[data-lib-filter]");
        if (!b) return;
        filter = b.dataset.libFilter;
        $("libFilters").querySelectorAll("[data-lib-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        renderGrid();
    });
    $("libSearch").addEventListener("input", (e) => { query = e.target.value; renderGrid(); });

    render();
})();
