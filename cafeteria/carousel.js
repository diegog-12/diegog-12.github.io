/* =========================================================
   Contexto — carrusel interactivo de la carta (con fotos)
   Se arrastra con el dedo o el mouse, con flechas y con el teclado.
   ========================================================= */

(() => {
    const roots = document.querySelectorAll("[data-menu-carousel]");
    if (!roots.length || typeof PRODUCTS === "undefined") return;

    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const soles = (n) => `S/ ${n.toFixed(2)}`;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const CATS = ["calientes", "frios", "aperitivos", "postres"];

    roots.forEach((root) => {
        let cat = root.dataset.start || "calientes";
        let list = [];
        let active = 0;
        let drag = null;
        let suppressClick = false;

        root.innerHTML = `
            <div class="mc-bg" aria-hidden="true"><span></span></div>
            <div class="mc-tabs" role="tablist" aria-label="Categorías de la carta">
                ${CATS.map((c) => `<button type="button" role="tab" class="mc-tab" data-cat="${c}" aria-selected="false">${esc(CATEGORY_TITLE[c])}<span>${PRODUCTS.filter((p) => p.category === c).length}</span></button>`).join("")}
            </div>
            <div class="mc-body">
                <div class="mc-stage" tabindex="0" aria-label="Productos. Usa las flechas para moverte."></div>
                <div class="mc-info" aria-live="polite">
                    <p class="mc-cat"></p>
                    <h3 class="mc-name"></h3>
                    <p class="mc-desc"></p>
                    <div class="mc-buy">
                        <span class="mc-price"></span>
                        <button type="button" class="btn btn-cream mc-add">+ Agregar al pedido</button>
                    </div>
                    <div class="mc-nav">
                        <button type="button" class="round-btn mc-prev" aria-label="Producto anterior"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg></button>
                        <span class="mc-count"></span>
                        <button type="button" class="round-btn mc-next" aria-label="Producto siguiente"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg></button>
                    </div>
                    <div class="mc-dots" aria-hidden="true"></div>
                </div>
            </div>
            <p class="mc-hint">Desliza o arrastra las fotos</p>`;

        const $ = (sel) => root.querySelector(sel);
        const stage = $(".mc-stage");
        const bg = $(".mc-bg span");

        function photo(p) {
            return p.photo
                ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" decoding="async" draggable="false">`
                : `<span class="mc-illus" style="--c:${p.color}">${productArt(p, "")}</span>`;
        }

        function build() {
            list = PRODUCTS.filter((p) => p.category === cat);
            active = Math.min(active, list.length - 1);
            stage.innerHTML = list.map((p, i) => `
                <button type="button" class="mc-card" data-i="${i}" tabindex="-1" aria-label="${esc(p.name)}, ${soles(p.price)}">
                    <span class="mc-photo">${photo(p)}</span>
                    <span class="mc-cap"><b>${esc(p.name)}</b><i>${soles(p.price)}</i></span>
                </button>`).join("");
            root.querySelectorAll(".mc-tab").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.cat === cat)));
            $(".mc-dots").innerHTML = list.map(() => "<i></i>").join("");
            layout();
            info(false);
        }

        function layout(dragShift = 0) {
            const cards = stage.querySelectorAll(".mc-card");
            cards.forEach((card, i) => {
                const o = i - active + dragShift;
                const a = Math.abs(o);
                const visible = a < 3.2;
                card.style.transform = `translate(-50%, 0) translateX(${o * 54}%) translateZ(${-a * 140}px) rotateY(${Math.max(-50, Math.min(50, -o * 24))}deg) scale(${1 - Math.min(a, 3) * 0.06})`;
                card.style.opacity = visible ? String(Math.max(0, 1 - a * 0.22)) : "0";
                card.style.zIndex = String(100 - Math.round(a * 10));
                card.style.filter = a > 0.5 ? `saturate(${1 - Math.min(a, 2) * 0.25}) brightness(${1 - Math.min(a, 2) * 0.08})` : "none";
                card.classList.toggle("is-active", Math.round(o) === 0);
                card.style.pointerEvents = visible ? "auto" : "none";
            });
        }

        function info(animate = true) {
            const p = list[active];
            if (!p) return;
            $(".mc-cat").textContent = CATEGORY_LABEL[p.category] || "";
            $(".mc-name").textContent = p.name;
            $(".mc-desc").textContent = p.desc;
            $(".mc-price").textContent = soles(p.price);
            $(".mc-count").textContent = `${String(active + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
            $(".mc-prev").disabled = active === 0;
            $(".mc-next").disabled = active === list.length - 1;
            [...$(".mc-dots").children].forEach((d, i) => d.classList.toggle("on", i === active));
            root.style.setProperty("--mc-color", p.color || "#1D5457");
            bg.style.backgroundImage = p.photo ? `url("${p.photo}")` : "none";
            const add = $(".mc-add");
            add.dataset.id = p.id;
            add.classList.remove("added");
            add.textContent = "+ Agregar al pedido";
            if (animate && !reduce.matches) {
                const box = $(".mc-info");
                box.classList.remove("swap"); void box.offsetWidth; box.classList.add("swap");
            }
        }

        function go(i) {
            const next = Math.max(0, Math.min(list.length - 1, i));
            if (next === active) { layout(); return; }
            active = next;
            layout();
            info();
        }

        // pestañas de categoría
        root.querySelectorAll(".mc-tab").forEach((t) => t.addEventListener("click", () => {
            if (t.dataset.cat === cat) return;
            cat = t.dataset.cat;
            active = 0;
            stage.classList.add("switching");
            build();
            requestAnimationFrame(() => stage.classList.remove("switching"));
        }));

        $(".mc-prev").addEventListener("click", () => go(active - 1));
        $(".mc-next").addEventListener("click", () => go(active + 1));

        // tocar una foto lateral la trae al centro
        stage.addEventListener("click", (e) => {
            if (suppressClick) { suppressClick = false; return; }
            const card = e.target.closest(".mc-card");
            if (card) go(Number(card.dataset.i));
        });

        // teclado
        stage.addEventListener("keydown", (e) => {
            const map = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: list.length - 1 };
            if (e.key in map) { e.preventDefault(); go(map[e.key]); }
            if (e.key === "Enter") { e.preventDefault(); $(".mc-add").click(); }
        });

        // arrastrar con dedo o mouse
        stage.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            const card = stage.querySelector(".mc-card.is-active") || stage.querySelector(".mc-card");
            drag = { x: e.clientX, y: e.clientY, w: (card?.offsetWidth || 240) * 0.54, moved: false, id: e.pointerId };
        });
        stage.addEventListener("pointermove", (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            const dx = e.clientX - drag.x;
            if (!drag.moved && Math.abs(dx) < 8) return;
            if (!drag.moved && Math.abs(e.clientY - drag.y) > Math.abs(dx)) { drag = null; return; } // scroll vertical
            if (!drag.moved) { drag.moved = true; try { stage.setPointerCapture(e.pointerId); } catch { /* puntero no capturable */ } stage.classList.add("dragging"); }
            let shift = dx / drag.w;
            if ((active === 0 && shift > 0) || (active === list.length - 1 && shift < 0)) shift *= 0.35; // resistencia en los extremos
            layout(shift);
        });
        const end = (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            const moved = drag.moved;
            const dx = e.clientX - drag.x;
            let steps = Math.round(-dx / drag.w);
            if (!steps && Math.abs(dx) > 40) steps = dx < 0 ? 1 : -1; // un deslizamiento corto también avanza
            stage.classList.remove("dragging");
            drag = null;
            if (moved) {
                suppressClick = true;
                setTimeout(() => (suppressClick = false), 50);
                go(active + steps);
            }
        };
        stage.addEventListener("pointerup", end);
        stage.addEventListener("pointercancel", end);

        // agregar al pedido
        $(".mc-add").addEventListener("click", () => {
            const btn = $(".mc-add");
            const id = Number(btn.dataset.id);
            const img = stage.querySelector(".mc-card.is-active .mc-photo");
            if (typeof addToCart === "function") addToCart(id, img || btn);
            btn.classList.add("added");
            btn.textContent = "✓ Agregado";
            clearTimeout(btn._t);
            btn._t = setTimeout(() => { btn.classList.remove("added"); btn.textContent = "+ Agregar al pedido"; }, 1500);
        });

        build();
    });
})();
