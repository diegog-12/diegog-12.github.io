/* =========================================================
   Contexto — comunidad: chat en vivo y foro
   Con Firebase: todos los comensales ven lo mismo en tiempo real.
   Sin Firebase (modo de prueba): se guarda solo en este navegador.
   ========================================================= */

(() => {
    if (typeof CTX === "undefined") return;

    const LIMITS = { chat: 500, title: 120, post: 2000, comment: 1000 };
    const COOLDOWN = { chat: 3000, post: 60000, comment: 10000 }; // iguales a las reglas del servidor
    const TOPICS = { libros: "Libros", cafe: "Café y carta", noticias: "Noticias para verificar", sugerencias: "Sugerencias" };

    // Filtro básico de palabras ofensivas (se compara sin tildes y por palabra completa)
    const BLOCKED = ["mierda", "puta", "puto", "putas", "putos", "cojudo", "cojuda", "cojudos", "huevon", "huevona", "huevones", "conchatumadre", "conchasumadre", "ctm", "csm", "imbecil", "imbeciles", "idiota", "idiotas", "estupido", "estupida", "pendejo", "pendeja", "maricon", "marica", "carajo", "joder", "verga", "pinga", "cabron", "cabrona", "mrd", "ptm"];
    const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const hasBlocked = (text) => {
        const words = norm(text).split(/[^a-z0-9ñ]+/);
        return words.some((w) => BLOCKED.includes(w));
    };

    const err = (message, code = "invalid") => Object.assign(new Error(message), { code });
    const lastAt = { chat: 0, post: 0, comment: 0 };

    function check(kind, text, max, minLen = 1) {
        if (!CTX.current()) throw err("Inicia sesión para participar.", "login");
        const t = String(text || "").replace(/\s+\n/g, "\n").trim();
        if (t.length < minLen) throw err(minLen > 1 ? `Escribe al menos ${minLen} caracteres.` : "Escribe algo antes de enviar.");
        if (t.length > max) throw err(`Máximo ${max} caracteres.`);
        if (hasBlocked(t)) throw err("Tu mensaje tiene palabras ofensivas. Por favor, reescríbelo con respeto.", "blocked");
        const wait = COOLDOWN[kind] - (Date.now() - lastAt[kind]);
        if (kind && wait > 0) throw err(`Espera ${Math.ceil(wait / 1000)} s antes de volver a publicar.`, "rate");
        return t;
    }

    /* ---------- modo de prueba (solo este navegador) ---------- */

    const Local = (() => {
        const read = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
        const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* lleno */ } emit(); };
        const listeners = new Set();
        const emit = () => listeners.forEach((fn) => fn());
        window.addEventListener("storage", (e) => { if (e.key && e.key.startsWith("ctx_comm_")) emit(); });
        const uid = () => CTX.current()?.uid;
        const author = () => { const u = CTX.current(); return { uid: u.uid, name: u.name, username: u.username, color: u.color || "", staff: false }; };
        const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
        const listen = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };

        return {
            listenChat(cb) {
                return listen(() => cb(read("ctx_comm_chat", []).filter((m) => !m.hidden).slice(-80)));
            },
            async sendChat(text) {
                const all = read("ctx_comm_chat", []);
                all.push({ id: newId(), ...author(), text, at: Date.now(), hidden: false, reports: 0 });
                write("ctx_comm_chat", all.slice(-300));
            },
            async hideChat(id) { write("ctx_comm_chat", read("ctx_comm_chat", []).map((m) => (m.id === id ? { ...m, hidden: true } : m))); },
            async reportChat(id) {
                const key = `ctx_comm_rep_chat_${id}`;
                const who = read(key, []);
                if (who.includes(uid())) throw err("Ya reportaste este mensaje.", "dup");
                write(key, [...who, uid()]);
                write("ctx_comm_chat", read("ctx_comm_chat", []).map((m) => (m.id === id ? { ...m, reports: (m.reports || 0) + 1 } : m)));
            },
            listenPosts(topic, max, cb) {
                return listen(() => {
                    const list = read("ctx_comm_posts", []).filter((p) => !p.hidden && (topic === "todos" || p.topic === topic)).sort((a, b) => b.createdAt - a.createdAt);
                    cb(list.slice(0, max), list.length > max);
                });
            },
            async createPost({ topic, title, text }) {
                const all = read("ctx_comm_posts", []);
                const id = newId();
                all.push({ id, ...author(), topic, title, text, createdAt: Date.now(), likeCount: 0, commentCount: 0, reports: 0, hidden: false });
                write("ctx_comm_posts", all);
                return id;
            },
            async isLiked(postId) { return read(`ctx_comm_likes_${postId}`, []).includes(uid()); },
            async toggleLike(postId) {
                const key = `ctx_comm_likes_${postId}`;
                const likes = read(key, []);
                const liked = !likes.includes(uid());
                const next = liked ? [...likes, uid()] : likes.filter((x) => x !== uid());
                write(key, next);
                write("ctx_comm_posts", read("ctx_comm_posts", []).map((p) => (p.id === postId ? { ...p, likeCount: next.length } : p)));
                return liked;
            },
            async reportPost(postId) {
                const key = `ctx_comm_rep_post_${postId}`;
                const who = read(key, []);
                if (who.includes(uid())) throw err("Ya reportaste esta publicación.", "dup");
                write(key, [...who, uid()]);
                write("ctx_comm_posts", read("ctx_comm_posts", []).map((p) => (p.id === postId ? { ...p, reports: (p.reports || 0) + 1 } : p)));
            },
            async hidePost(postId) { write("ctx_comm_posts", read("ctx_comm_posts", []).map((p) => (p.id === postId ? { ...p, hidden: true } : p))); },
            listenComments(postId, cb) {
                return listen(() => cb(read(`ctx_comm_comments_${postId}`, []).filter((c) => !c.hidden)));
            },
            async addComment(postId, text) {
                const key = `ctx_comm_comments_${postId}`;
                const list = read(key, []);
                list.push({ id: newId(), ...author(), text, createdAt: Date.now(), hidden: false });
                write(key, list);
                write("ctx_comm_posts", read("ctx_comm_posts", []).map((p) => (p.id === postId ? { ...p, commentCount: list.filter((c) => !c.hidden).length } : p)));
            },
            async hideComment(postId, cid) {
                const key = `ctx_comm_comments_${postId}`;
                const list = read(key, []).map((c) => (c.id === cid ? { ...c, hidden: true } : c));
                write(key, list);
            },
        };
    })();

    const impl = () => {
        const b = CTX._internal.getBackend();
        return b && b.community ? b.community : Local;
    };

    let staffCache = null;
    document.addEventListener("ctx:change", () => { staffCache = null; });

    CTX.Community = {
        TOPICS, LIMITS,
        isLive: () => !!(CTX._internal.getBackend() && CTX._internal.getBackend().community),
        isStaff() {
            if (!CTX.current()) return Promise.resolve(false);
            if (!staffCache) staffCache = CTX.Staff.isStaff().catch(() => false);
            return staffCache;
        },
        listenChat: (cb, onError) => impl().listenChat(cb, onError),
        async sendChat(text) {
            const t = check("chat", text, LIMITS.chat);
            await impl().sendChat(t);
            lastAt.chat = Date.now();
        },
        hideChat: (id) => impl().hideChat(id),
        reportChat: (id) => { if (!CTX.current()) throw err("Inicia sesión para reportar.", "login"); return impl().reportChat(id); },
        listenPosts: (topic, max, cb, onError) => impl().listenPosts(topic, max, cb, onError),
        async createPost({ topic, title, text }) {
            if (!TOPICS[topic]) throw err("Elige un tema.");
            const ti = check(null, title, LIMITS.title, 3);
            const tx = check("post", text, LIMITS.post);
            const id = await impl().createPost({ topic, title: ti, text: tx });
            lastAt.post = Date.now();
            return id;
        },
        isLiked: (postId) => impl().isLiked(postId),
        toggleLike(postId) { if (!CTX.current()) throw err("Inicia sesión para dar me gusta.", "login"); return impl().toggleLike(postId); },
        reportPost(postId) { if (!CTX.current()) throw err("Inicia sesión para reportar.", "login"); return impl().reportPost(postId); },
        hidePost: (postId) => impl().hidePost(postId),
        listenComments: (postId, cb, onError) => impl().listenComments(postId, cb, onError),
        async addComment(postId, text) {
            const t = check("comment", text, LIMITS.comment);
            await impl().addComment(postId, t);
            lastAt.comment = Date.now();
        },
        hideComment: (postId, cid) => impl().hideComment(postId, cid),
    };
})();
