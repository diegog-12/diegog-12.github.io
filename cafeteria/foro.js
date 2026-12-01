/* =========================================================
   Contexto — foro de la comunidad
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const esc = CTX.esc;
    const C = CTX.Community;
    const PAGE = 20;

    let topic = "todos";
    let max = PAGE;
    let unsubPosts = null;
    let posts = [];
    let viewerIsStaff = false;
    const liked = new Map();          // postId -> true/false
    const openThreads = new Map();    // postId -> unsubscribe de comentarios
    const comments = new Map();       // postId -> lista

    const ICON = {
        heart: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>',
        comment: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>',
        flag: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/></svg>',
    };

    // Temas
    $("topicFilters").innerHTML = [["todos", "Todos"], ...Object.entries(C.TOPICS)]
        .map(([k, v]) => `<button type="button" class="chip" data-topic="${k}" aria-pressed="${k === "todos"}">${esc(v)}</button>`).join("");
    $("postTopic").innerHTML = `<option value="">Elige un tema</option>` + Object.entries(C.TOPICS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("");

    function setNotice(msg, kind = "error") {
        const el = $("forumNotice");
        el.textContent = msg;
        el.className = `forum-notice ${kind}`;
        el.hidden = !msg;
        if (msg) { clearTimeout(setNotice.t); setNotice.t = setTimeout(() => (el.hidden = true), 6000); }
    }

    /* ---------- publicaciones ---------- */

    function subscribe() {
        if (unsubPosts) unsubPosts();
        $("postList").setAttribute("aria-busy", "true");
        unsubPosts = C.listenPosts(topic, max, (list, more) => {
            posts = list;
            $("loadMore").hidden = !more;
            $("postList").removeAttribute("aria-busy");
            renderPosts();
            list.forEach((p) => { if (!liked.has(p.id) && CTX.current()) C.isLiked(p.id).then((v) => { liked.set(p.id, v); paintLike(p.id); }); });
        }, (e) => setNotice(e.message));
    }

    function postHTML(p) {
        const me = CTX.current();
        const mine = me && p.uid === me.uid;
        const isLiked = liked.get(p.id);
        const long = p.text.length > 420;
        return `<article class="post-card" data-id="${esc(p.id)}">
            <header class="post-head">
                <span class="avatar" style="--av:${esc(p.color || "#1D5457")}">${esc(CTX.initials(p.name))}</span>
                <div>
                    <p class="post-author"><b>${esc(p.name)}</b>${p.staff ? `<span class="cc-staff">Contexto</span>` : ""} <span>@${esc(p.username)}</span></p>
                    <p class="post-time"><time>${esc(CTX.timeAgo(p.createdAt))}</time> · <span class="post-topic t-${esc(p.topic)}">${esc(C.TOPICS[p.topic] || "")}</span></p>
                </div>
            </header>
            <h2 class="post-title">${esc(p.title)}</h2>
            <p class="post-text${long ? " clamp" : ""}">${esc(p.text)}</p>
            ${long ? `<button type="button" class="link-btn post-more" data-act="more">Ver más</button>` : ""}
            <footer class="post-actions">
                <button type="button" class="post-btn like${isLiked ? " on" : ""}" data-act="like" aria-pressed="${!!isLiked}">${ICON.heart}<span class="n">${p.likeCount}</span><span class="sr-only"> me gusta</span></button>
                <button type="button" class="post-btn" data-act="comments" aria-expanded="${openThreads.has(p.id)}">${ICON.comment}<span class="n">${p.commentCount}</span><span class="sr-only"> comentarios</span></button>
                <span class="post-spacer"></span>
                ${viewerIsStaff && p.reports ? `<span class="post-reports">${p.reports} reporte${p.reports > 1 ? "s" : ""}</span>` : ""}
                ${!me ? "" : mine
                    ? `<button type="button" class="post-btn subtle" data-act="delete">Eliminar</button>`
                    : viewerIsStaff
                        ? `<button type="button" class="post-btn subtle" data-act="hide">Ocultar</button>`
                        : `<button type="button" class="post-btn subtle" data-act="report">${ICON.flag}Reportar</button>`}
            </footer>
            <div class="thread" ${openThreads.has(p.id) ? "" : "hidden"}></div>
        </article>`;
    }

    function renderPosts() {
        const list = $("postList");
        if (!posts.length) {
            list.innerHTML = `<div class="forum-empty"><h2>Todavía no hay publicaciones${topic !== "todos" ? " en este tema" : ""}</h2><p>¡Sé la primera persona en compartir tu opinión!</p></div>`;
            return;
        }
        // Conserva lo que el usuario está escribiendo en comentarios abiertos
        const drafts = {};
        list.querySelectorAll(".comment-form input").forEach((i) => { const id = i.closest(".post-card")?.dataset.id; if (id && i.value) drafts[id] = i.value; });
        list.innerHTML = posts.map(postHTML).join("");
        openThreads.forEach((_, id) => renderThread(id, drafts[id]));
    }

    function paintLike(id) {
        const btn = document.querySelector(`.post-card[data-id="${CSS.escape(id)}"] [data-act="like"]`);
        if (!btn) return;
        btn.classList.toggle("on", !!liked.get(id));
        btn.setAttribute("aria-pressed", String(!!liked.get(id)));
    }

    /* ---------- comentarios ---------- */

    function renderThread(id, draft = "") {
        const card = document.querySelector(`.post-card[data-id="${CSS.escape(id)}"]`);
        if (!card) return;
        const box = card.querySelector(".thread");
        box.hidden = false;
        const me = CTX.current();
        const list = comments.get(id);
        box.innerHTML = `
            <ul class="comment-list">${!list ? `<li class="muted small">Cargando comentarios…</li>` : !list.length ? `<li class="muted small">Sin comentarios todavía.</li>` : list.map((c) => {
                const mine = me && c.uid === me.uid;
                return `<li class="comment">
                    <span class="avatar avatar-sm" style="--av:${esc(c.color || "#1D5457")}">${esc(CTX.initials(c.name))}</span>
                    <div class="comment-body">
                        <p class="post-author"><b>${esc(c.name)}</b>${c.staff ? `<span class="cc-staff">Contexto</span>` : ""} <span>@${esc(c.username)}</span> · <time>${esc(CTX.timeAgo(c.createdAt))}</time></p>
                        <p>${esc(c.text)}</p>
                        ${mine ? `<button type="button" class="link-btn small" data-act="del-comment" data-cid="${esc(c.id)}">Eliminar</button>`
                            : viewerIsStaff ? `<button type="button" class="link-btn small" data-act="hide-comment" data-cid="${esc(c.id)}">Ocultar</button>` : ""}
                    </div>
                </li>`;
            }).join("")}</ul>
            ${me ? `<form class="comment-form">
                    <input type="text" maxlength="${C.LIMITS.comment}" placeholder="Escribe un comentario…" aria-label="Escribe un comentario" value="${esc(draft)}">
                    <button type="submit" class="btn btn-primary">Comentar</button>
                </form>`
                : `<p class="small"><a href="perfil.html?volver=foro">Inicia sesión</a> para comentar.</p>`}`;
    }

    function toggleThread(id) {
        if (openThreads.has(id)) {
            openThreads.get(id)();
            openThreads.delete(id);
            comments.delete(id);
            const card = document.querySelector(`.post-card[data-id="${CSS.escape(id)}"]`);
            if (card) { card.querySelector(".thread").hidden = true; card.querySelector('[data-act="comments"]').setAttribute("aria-expanded", "false"); }
            return;
        }
        openThreads.set(id, () => {});
        renderThread(id);
        const unsub = C.listenComments(id, (list) => { comments.set(id, list); const draft = document.querySelector(`.post-card[data-id="${CSS.escape(id)}"] .comment-form input`)?.value || ""; renderThread(id, draft); }, (e) => setNotice(e.message));
        openThreads.set(id, unsub);
        document.querySelector(`.post-card[data-id="${CSS.escape(id)}"] [data-act="comments"]`)?.setAttribute("aria-expanded", "true");
    }

    /* ---------- acciones ---------- */

    $("postList").addEventListener("click", async (e) => {
        const b = e.target.closest("[data-act]");
        if (!b) return;
        const card = b.closest(".post-card");
        const id = card?.dataset.id;
        const act = b.dataset.act;
        try {
            if (act === "more") { card.querySelector(".post-text").classList.remove("clamp"); b.remove(); return; }
            if (act === "comments") { toggleThread(id); return; }
            if (!CTX.current() && ["like", "report"].includes(act)) { setNotice("Inicia sesión para participar en el foro."); return; }
            if (act === "like") {
                b.disabled = true;
                const v = await C.toggleLike(id);
                liked.set(id, v);
                paintLike(id);
                b.disabled = false;
                return;
            }
            if (act === "report") { if (!confirm("¿Reportar esta publicación al personal de Contexto?")) return; await C.reportPost(id); setNotice("Gracias, el personal revisará la publicación.", "ok"); return; }
            if (act === "delete") { if (!confirm("¿Eliminar tu publicación?")) return; await C.hidePost(id); setNotice("Publicación eliminada.", "ok"); return; }
            if (act === "hide") { if (!confirm("¿Ocultar esta publicación para todos?")) return; await C.hidePost(id); setNotice("Publicación ocultada.", "ok"); return; }
            if (act === "del-comment" || act === "hide-comment") {
                if (!confirm(act === "del-comment" ? "¿Eliminar tu comentario?" : "¿Ocultar este comentario para todos?")) return;
                await C.hideComment(id, b.dataset.cid);
            }
        } catch (err) {
            b.disabled = false;
            setNotice(err.message);
        }
    });

    $("postList").addEventListener("submit", async (e) => {
        const f = e.target.closest(".comment-form");
        if (!f) return;
        e.preventDefault();
        const id = f.closest(".post-card").dataset.id;
        const input = f.querySelector("input");
        const btn = f.querySelector("button");
        btn.disabled = true;
        try {
            await C.addComment(id, input.value);
            input.value = "";
        } catch (err) { setNotice(err.message); }
        finally { btn.disabled = false; }
    });

    /* ---------- nueva publicación ---------- */

    const counter = () => { $("postCount").textContent = `${$("postText").value.length} / ${C.LIMITS.post}`; };
    $("postText").addEventListener("input", counter);
    $("newPostForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = $("publishBtn");
        btn.disabled = true;
        try {
            await C.createPost({ topic: $("postTopic").value, title: $("postTitle").value, text: $("postText").value });
            $("newPostForm").reset();
            counter();
            $("composer").open = false;
            setNotice("¡Publicado! Ya lo puede ver toda la comunidad.", "ok");
            if (topic !== "todos" && topic !== $("postTopic").value) {
                topic = "todos";
                document.querySelectorAll("[data-topic]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.topic === "todos")));
                subscribe();
            }
        } catch (err) { setNotice(err.message); }
        finally { btn.disabled = false; }
    });

    $("topicFilters").addEventListener("click", (e) => {
        const b = e.target.closest("[data-topic]");
        if (!b || b.dataset.topic === topic) return;
        topic = b.dataset.topic;
        max = PAGE;
        document.querySelectorAll("[data-topic]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        openThreads.forEach((u) => u());
        openThreads.clear();
        comments.clear();
        subscribe();
    });
    $("loadMore").addEventListener("click", () => { max += PAGE; subscribe(); });

    async function refreshViewer() {
        const me = CTX.current();
        viewerIsStaff = me ? await C.isStaff() : false;
        $("composerWrap").hidden = !me;
        $("joinBox").hidden = !!me;
        $("modeNote").hidden = C.isLive();
        if (!me) liked.clear();
        renderPosts();
    }

    CTX.ready.then(() => { refreshViewer(); subscribe(); });
    document.addEventListener("ctx:change", refreshViewer);
    // Actualiza los "hace X min" cada minuto
    setInterval(() => { if (!document.querySelector(".comment-form input:focus")) renderPosts(); }, 60000);
})();
