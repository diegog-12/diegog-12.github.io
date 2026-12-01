/* =========================================================
   Contexto — cuentas, cartilla de sellos, lectura y escáner QR

   ⚠️ IMPORTANTE: esta web no tiene servidor (GitHub Pages).
   Las cuentas y los sellos se guardan en el navegador de cada
   persona (localStorage). Sirve para usar y mostrar la idea,
   pero alguien podría borrar sus datos y volver a sellar.
   Para que sea a prueba de trampas y la cuenta se comparta
   entre dispositivos, conecta un servidor (por ejemplo Firebase):
   solo hay que reemplazar las funciones de "Almacén" de abajo.
   ========================================================= */

const CTX = (() => {
    const LOYALTY = (typeof SITE !== "undefined" && SITE.loyalty) || { stamps: 8, reward: "un premio" };
    const MAX_ATTEMPTS = (typeof SITE !== "undefined" && SITE.quizAttemptsPerDay) || 3;
    const AVATAR_COLORS = ["#E87A14", "#1D5457", "#A23B5C", "#2E4766", "#4E6B3A", "#C24E16"];

    /* ---------- utilidades ---------- */

    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    // Fecha de hoy en Perú (AAAA-MM-DD): la cartilla se reinicia a medianoche de Lima
    function today(d = new Date()) {
        try { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
        catch { return d.toISOString().slice(0, 10); }
    }
    function addDays(dateStr, n) {
        const d = new Date(`${dateStr}T12:00:00Z`);
        d.setUTCDate(d.getUTCDate() + n);
        return d.toISOString().slice(0, 10);
    }
    function timeAgo(ts) {
        const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
        if (s < 60) return "hace un momento";
        const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
        const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
        const d = Math.round(h / 24); if (d < 30) return `hace ${d} día${d > 1 ? "s" : ""}`;
        return new Date(ts).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
    }
    function initials(name) {
        return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "?";
    }
    async function hash(text) {
        if (window.crypto?.subtle) {
            const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
            return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
        }
        return `plain:${btoa(unescape(encodeURIComponent(text)))}`;
    }

    /* ---------- Almacén (reemplazable por un servidor) ---------- */

    const Store = {
        read(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
        write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
        users() { return this.read("ctx_users", {}); },
        saveUsers(u) { this.write("ctx_users", u); },
        session() { return this.read("ctx_session", null); },
        setSession(username) { username ? this.write("ctx_session", username) : localStorage.removeItem("ctx_session"); },
        data(username) {
            return Object.assign({
                stamps: [], cardsCompleted: 0, correct: 0, wrong: 0, correctDays: [],
                attempts: { date: "", n: 0 }, activity: [], reading: null, finished: [],
            }, this.read(`ctx_data_${username}`, {}));
        },
        saveData(username, data) { this.write(`ctx_data_${username}`, data); },
    };

    /* ---------- cuentas ---------- */

    const normUser = (u) => String(u || "").trim().toLowerCase().replace(/^@/, "");

    async function register({ name, username, password }) {
        name = String(name || "").trim();
        username = normUser(username);
        if (name.length < 2) throw new Error("Escribe tu nombre.");
        if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error("El usuario debe tener de 3 a 20 letras, números, punto o guion bajo.");
        if (String(password || "").length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
        const users = Store.users();
        if (users[username]) throw new Error("Ese usuario ya existe en este dispositivo. Inicia sesión.");
        users[username] = {
            name, username, pass: await hash(`${username}:${password}`), created: Date.now(), bio: "",
            color: AVATAR_COLORS[Object.keys(users).length % AVATAR_COLORS.length],
        };
        Store.saveUsers(users);
        Store.setSession(username);
        const d = Store.data(username);
        d.activity.unshift({ type: "join", text: "se unió a Contexto", ts: Date.now() });
        Store.saveData(username, d);
        applyPendingStamp();
        return users[username];
    }

    async function login({ username, password }) {
        username = normUser(username);
        const u = Store.users()[username];
        if (!u || u.pass !== (await hash(`${username}:${password}`))) throw new Error("Usuario o contraseña incorrectos.");
        Store.setSession(username);
        applyPendingStamp();
        return u;
    }

    function logout() { Store.setSession(null); }

    function current() {
        const username = Store.session();
        if (!username) return null;
        const u = Store.users()[username];
        return u ? { ...u } : null;
    }

    function updateProfile(changes) {
        const me = current();
        if (!me) return;
        const users = Store.users();
        Object.assign(users[me.username], {
            name: String(changes.name ?? me.name).trim() || me.name,
            bio: String(changes.bio ?? me.bio).slice(0, 160),
        });
        Store.saveUsers(users);
    }

    function data() { const me = current(); return me ? Store.data(me.username) : null; }
    function save(d) { const me = current(); if (me) Store.saveData(me.username, d); }
    function activity(d, type, text, extra = {}) {
        d.activity.unshift({ type, text, ts: Date.now(), ...extra });
        d.activity = d.activity.slice(0, 60);
    }

    /* ---------- reto y cartilla ---------- */

    // Intentos del día (también para invitados, guardados en este navegador)
    function attemptsKey() { const me = current(); return me ? null : "ctx_guest_attempts"; }
    function attemptsToday() {
        const t = today();
        if (attemptsKey()) { const a = Store.read(attemptsKey(), { date: "", n: 0 }); return a.date === t ? a.n : 0; }
        const d = data(); return d.attempts.date === t ? d.attempts.n : 0;
    }
    function useAttempt() {
        const t = today();
        if (attemptsKey()) { const n = attemptsToday() + 1; Store.write(attemptsKey(), { date: t, n }); return n; }
        const d = data(); d.attempts = { date: t, n: (d.attempts.date === t ? d.attempts.n : 0) + 1 }; save(d); return d.attempts.n;
    }
    const attemptsLeft = () => Math.max(0, MAX_ATTEMPTS - attemptsToday());

    function stampedToday() {
        const d = data();
        return !!d && d.stamps.includes(today());
    }

    // Registra una respuesta. Si es correcta y hay sesión, intenta sellar (1 vez al día).
    function recordAnswer(question, correct) {
        const d = data();
        if (!d) {
            if (correct) sessionStorage.setItem("ctx_pending_stamp", today());
            return { stamped: false, needsLogin: correct };
        }
        if (correct) {
            d.correct += 1;
            if (!d.correctDays.includes(today())) d.correctDays.push(today());
            activity(d, "correct", "acertó un reto", { claim: question.claim });
        } else {
            d.wrong += 1;
        }
        save(d);
        return correct ? stampToday() : { stamped: false };
    }

    function stampToday() {
        const d = data();
        if (!d) return { stamped: false, needsLogin: true };
        const t = today();
        if (d.stamps.includes(t)) return { stamped: false, already: true, count: currentCardCount(d) };
        if (d.pendingReward) return { stamped: false, full: true, count: currentCardCount(d) };
        d.stamps.push(t);
        const count = currentCardCount(d);
        let completed = false;
        if (count === LOYALTY.stamps) {
            completed = true;
            d.cardsCompleted += 1;
            d.pendingReward = { since: Date.now(), code: rewardCode() };
            activity(d, "card", `completó su cartilla y ganó ${LOYALTY.reward}`);
        } else {
            activity(d, "stamp", `ganó un sello (${count} de ${LOYALTY.stamps})`);
        }
        save(d);
        sessionStorage.removeItem("ctx_pending_stamp");
        return { stamped: true, count, completed };
    }

    // Sellos en la cartilla actual (una cartilla completa queda llena hasta que se canjea)
    function currentCardCount(d = data()) {
        if (!d) return 0;
        const n = d.stamps.length - (d.redeemedStamps || 0);
        return Math.min(n, LOYALTY.stamps);
    }

    function redeemReward() {
        const d = data();
        if (!d || !d.pendingReward) return;
        d.redeemedStamps = (d.redeemedStamps || 0) + LOYALTY.stamps;
        activity(d, "redeem", `canjeó su premio: ${LOYALTY.reward}`);
        delete d.pendingReward;
        save(d);
    }

    function rewardCode() {
        const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        return Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
    }

    function applyPendingStamp() {
        const pending = sessionStorage.getItem("ctx_pending_stamp");
        if (pending && pending === today()) {
            const d = data();
            if (d) {
                d.correct += 1;
                if (!d.correctDays.includes(today())) d.correctDays.push(today());
                activity(d, "correct", "acertó un reto");
                save(d);
                return stampToday();
            }
        }
        return null;
    }

    function streak(d = data()) {
        if (!d || !d.correctDays.length) return 0;
        const set = new Set(d.correctDays);
        let day = set.has(today()) ? today() : addDays(today(), -1);
        let n = 0;
        while (set.has(day)) { n += 1; day = addDays(day, -1); }
        return n;
    }

    /* ---------- lectura ---------- */

    function setReading(book) {
        const d = data(); if (!d) return;
        d.reading = { id: book.id, title: book.title, author: book.author, color: book.color, total: book.pages, page: 0, started: Date.now() };
        activity(d, "book", `empezó a leer “${book.title}”`);
        save(d);
    }
    function updatePage(page, total) {
        const d = data(); if (!d || !d.reading) return;
        const r = d.reading;
        r.total = Math.max(1, Math.round(Number(total) || r.total));
        r.page = Math.min(r.total, Math.max(0, Math.round(Number(page) || 0)));
        if (r.page >= r.total) {
            if (!d.finished.some((f) => f.id === r.id)) d.finished.unshift({ id: r.id, title: r.title, author: r.author, color: r.color, ts: Date.now() });
            activity(d, "finish", `terminó de leer “${r.title}”`);
        } else {
            const last = d.activity[0];
            if (last && last.type === "page" && last.bookId === r.id) d.activity.shift();
            activity(d, "page", `va en la página ${r.page} de “${r.title}”`, { bookId: r.id });
        }
        save(d);
    }

    /* ---------- piezas de interfaz ---------- */

    const BEAN = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="7" ry="10" transform="rotate(30 12 12)" fill="currentColor"/><path d="M9 4c4 4-2 12 6 16" stroke="rgba(255,250,243,.85)" stroke-width="1.8" fill="none" transform="rotate(30 12 12)"/></svg>';

    // Dibuja la cartilla de sellos (estilo tarjeta de fidelidad de barbería)
    function renderCard(el, { animateLast = false } = {}) {
        if (!el) return;
        const me = current();
        const d = data();
        const count = currentCardCount(d);
        const slots = Array.from({ length: LOYALTY.stamps }, (_, i) => {
            const filled = i < count;
            const fresh = animateLast && i === count - 1;
            const isReward = i === LOYALTY.stamps - 1;
            return `<li class="slot${filled ? " filled" : ""}${fresh ? " fresh" : ""}${isReward ? " reward" : ""}" aria-label="${filled ? "Sello" : "Casilla vacía"} ${i + 1}">
                <span class="slot-num">${isReward && !filled ? "★" : i + 1}</span>
                <span class="slot-stamp">${BEAN}</span>
            </li>`;
        }).join("");
        const done = d?.pendingReward;
        el.innerHTML = `
            <div class="cartilla-card">
                <div class="cartilla-head">
                    <div>
                        <p class="cartilla-brand"><span class="coffee-dot"></span> Contexto</p>
                        <p class="cartilla-title">Cartilla de sellos</p>
                    </div>
                    <p class="cartilla-owner">${me ? esc(me.name) : "Invitado"}</p>
                </div>
                <ol class="cartilla-slots">${slots}</ol>
                <p class="cartilla-foot">${done
                    ? `<strong>¡Cartilla completa!</strong> Muestra esta pantalla en caja para canjear ${esc(LOYALTY.reward)}. Código: <b class="reward-code">${esc(done.code)}</b>`
                    : `${count} de ${LOYALTY.stamps} sellos · Al completarla ganas <strong>${esc(LOYALTY.reward)}</strong> · 1 sello por día`}</p>
            </div>`;
    }

    // Chip de perfil en el menú
    function renderChips() {
        const me = current();
        document.querySelectorAll("[data-profile-chip]").forEach((a) => {
            a.href = "perfil.html";
            a.innerHTML = me
                ? `<span class="avatar avatar-sm" style="--av:${me.color}">${esc(initials(me.name))}</span><span class="chip-name">${esc(me.name.split(" ")[0])}</span>`
                : `<span class="avatar avatar-sm avatar-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span><span class="chip-name">Ingresar</span>`;
            a.setAttribute("aria-label", me ? `Mi perfil: ${me.name}` : "Iniciar sesión");
        });
    }

    /* ---------- escáner QR ---------- */

    let scannerEl = null;
    let stream = null;
    let rafId = 0;

    function loadJsQR() {
        if (window.jsQR) return Promise.resolve(window.jsQR);
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
            s.onload = () => resolve(window.jsQR);
            s.onerror = () => reject(new Error("No se pudo cargar el lector de QR."));
            document.head.appendChild(s);
        });
    }

    function retoUrlFrom(text) {
        try {
            const url = new URL(text, location.href);
            if (/reto\.html$/.test(url.pathname)) {
                return `reto.html${url.search}`;
            }
        } catch { /* no es una URL */ }
        return null;
    }

    async function openScanner() {
        if (!scannerEl) {
            scannerEl = document.createElement("div");
            scannerEl.className = "scanner";
            scannerEl.setAttribute("role", "dialog");
            scannerEl.setAttribute("aria-modal", "true");
            scannerEl.setAttribute("aria-label", "Escanear código QR");
            scannerEl.innerHTML = `
                <div class="scanner-box">
                    <div class="scanner-top">
                        <p><strong>Escanéame</strong> Apunta al QR de tu taza o empaque</p>
                        <button type="button" class="scanner-close" aria-label="Cerrar escáner"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
                    </div>
                    <div class="scanner-view">
                        <video playsinline muted></video>
                        <div class="scanner-frame" aria-hidden="true"><i></i><i></i><i></i><i></i><span class="scan-line"></span></div>
                        <p class="scanner-msg" role="status">Abriendo la cámara…</p>
                    </div>
                    <div class="scanner-actions">
                        <a class="btn btn-primary" href="reto.html">No tengo QR: jugar el reto</a>
                    </div>
                </div>`;
            document.body.appendChild(scannerEl);
            scannerEl.querySelector(".scanner-close").addEventListener("click", closeScanner);
            scannerEl.addEventListener("click", (e) => { if (e.target === scannerEl) closeScanner(); });
            document.addEventListener("keydown", (e) => { if (e.key === "Escape" && scannerEl?.classList.contains("open")) closeScanner(); });
        }
        const video = scannerEl.querySelector("video");
        const msg = scannerEl.querySelector(".scanner-msg");
        scannerEl.classList.add("open");
        document.body.classList.add("overlay-open");
        scannerEl.querySelector(".scanner-close").focus({ preventScroll: true });
        msg.textContent = "Abriendo la cámara…";
        msg.hidden = false;

        if (!navigator.mediaDevices?.getUserMedia) {
            msg.textContent = "Tu navegador no permite usar la cámara aquí. Usa la cámara de tu celular para escanear el QR o juega el reto con el botón de abajo.";
            return;
        }
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
            video.srcObject = stream;
            await video.play();
            msg.hidden = true;
        } catch (err) {
            msg.textContent = err && err.name === "NotAllowedError"
                ? "No diste permiso para usar la cámara. Actívalo en tu navegador o juega el reto con el botón de abajo."
                : "No pudimos abrir la cámara. Puedes escanear el QR con la cámara de tu celular o jugar el reto con el botón de abajo.";
            return;
        }

        let detector = null;
        if ("BarcodeDetector" in window) {
            try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); } catch { detector = null; }
        }
        let jsqr = null;
        if (!detector) {
            try { jsqr = await loadJsQR(); } catch (e) { msg.hidden = false; msg.textContent = e.message; return; }
        }
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        const tick = async () => {
            if (!stream) return;
            if (video.readyState >= 2) {
                let text = null;
                try {
                    if (detector) {
                        const codes = await detector.detect(video);
                        text = codes[0]?.rawValue || null;
                    } else {
                        const w = 480, h = Math.round((video.videoHeight / video.videoWidth) * 480) || 360;
                        canvas.width = w; canvas.height = h;
                        ctx.drawImage(video, 0, 0, w, h);
                        const img = ctx.getImageData(0, 0, w, h);
                        text = jsqr(img.data, w, h, { inversionAttempts: "dontInvert" })?.data || null;
                    }
                } catch { text = null; }
                if (text) {
                    const target = retoUrlFrom(text);
                    if (target) {
                        msg.hidden = false;
                        msg.textContent = "¡QR de Contexto detectado! Abriendo el reto…";
                        if (navigator.vibrate) navigator.vibrate(60);
                        stopCamera();
                        setTimeout(() => { location.href = target; }, 350);
                        return;
                    }
                    msg.hidden = false;
                    msg.textContent = "Este QR no es de Contexto. Busca el código impreso en tu taza o empaque.";
                }
            }
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
    }

    function stopCamera() {
        cancelAnimationFrame(rafId);
        if (stream) stream.getTracks().forEach((t) => t.stop());
        stream = null;
    }
    function closeScanner() {
        stopCamera();
        scannerEl?.classList.remove("open");
        document.body.classList.remove("overlay-open");
    }

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-open-scanner]");
        if (btn) { e.preventDefault(); openScanner(); }
    });

    document.addEventListener("DOMContentLoaded", renderChips);
    if (document.readyState !== "loading") renderChips();

    return {
        LOYALTY, MAX_ATTEMPTS, esc, today, timeAgo, initials,
        register, login, logout, current, updateProfile, data, save,
        attemptsToday, useAttempt, attemptsLeft, recordAnswer, stampToday, stampedToday,
        currentCardCount, redeemReward, streak, setReading, updatePage,
        renderCard, renderChips, openScanner, closeScanner,
    };
})();
