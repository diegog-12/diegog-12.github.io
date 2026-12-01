/* =========================================================
   Contexto — cuentas, cartilla de sellos, lectura y escáner QR

   Dos modos de guardado:
   • Firebase (seguro): si pegas tu configuración en firebase-config.js,
     las cuentas usan Firebase Authentication y los datos se guardan en
     Firestore. Las reglas de firebase/firestore.rules hacen que el
     servidor solo acepte UN sello por día por cuenta.
   • Local (demostración): sin configuración, todo se guarda en el
     navegador de cada persona (localStorage).
   ========================================================= */

const CTX = (() => {
    const LOYALTY = (typeof SITE !== "undefined" && SITE.loyalty) || { stamps: 8, reward: "un premio" };
    const MAX_ATTEMPTS = (typeof SITE !== "undefined" && SITE.quizAttemptsPerDay) || 3;
    const AVATAR_COLORS = ["#E87A14", "#1D5457", "#A23B5C", "#2E4766", "#4E6B3A", "#C24E16"];
    const DATA_FIELDS = ["correct", "wrong", "correctDays", "attempts", "reading", "finished", "redeemedStamps", "pendingReward", "cardsCompleted", "lastRewardDay"];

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
    // Día de Lima como número (días desde 1970): es el id del sello en Firestore
    const dayNumber = (dateStr) => { const [y, m, d] = dateStr.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
    const dayString = (n) => new Date(Number(n) * 86400000).toISOString().slice(0, 10);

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
    const normUser = (u) => String(u || "").trim().toLowerCase().replace(/^@/, "");
    const blankData = () => ({
        stamps: [], cardsCompleted: 0, correct: 0, wrong: 0, correctDays: [], attempts: { date: "", n: 0 },
        activity: [], reading: null, finished: [], redeemedStamps: 0, pendingReward: null, lastRewardDay: 0,
    });
    const pickColor = (seed) => AVATAR_COLORS[[...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

    function validateRegistration({ name, username, password, email }, needEmail) {
        name = String(name || "").trim();
        username = normUser(username);
        if (name.length < 2) throw new Error("Escribe tu nombre.");
        if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error("El usuario debe tener de 3 a 20 letras, números, punto o guion bajo.");
        if (needEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim())) throw new Error("Escribe un correo válido.");
        if (String(password || "").length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres.");
        return { name, username, email: String(email || "").trim(), password };
    }

    /* ---------- modo local (demostración) ---------- */

    const LocalBackend = {
        mode: "local",
        read(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
        write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* lleno o bloqueado */ } },
        users() { return this.read("ctx_users", {}); },
        load(username) {
            const u = this.users()[username];
            if (!u) return null;
            return { user: { ...u, uid: username }, data: Object.assign(blankData(), this.read(`ctx_data_${username}`, {})) };
        },
        persist() { if (state.user) this.write(`ctx_data_${state.user.username}`, state.data); },
        async init() {
            const s = this.read("ctx_session", null);
            const loaded = s ? this.load(s) : null;
            setState(loaded?.user || null, loaded?.data || null);
        },
        async register(input) {
            const { name, username, password } = validateRegistration(input, false);
            const users = this.users();
            if (users[username]) throw new Error("Ese usuario ya existe en este dispositivo. Inicia sesión.");
            users[username] = { name, username, pass: await hash(`${username}:${password}`), created: Date.now(), bio: "", color: pickColor(username) };
            this.write("ctx_users", users);
            this.write("ctx_session", username);
            const loaded = this.load(username);
            setState(loaded.user, loaded.data);
        },
        async login({ id, password }) {
            const username = normUser(id);
            const u = this.users()[username];
            if (!u || u.pass !== (await hash(`${username}:${password}`))) throw new Error("Usuario o contraseña incorrectos.");
            this.write("ctx_session", username);
            const loaded = this.load(username);
            setState(loaded.user, loaded.data);
        },
        async logout() { localStorage.removeItem("ctx_session"); setState(null, null); },
        async saveProfile(fields) {
            const users = this.users();
            Object.assign(users[state.user.username], fields);
            this.write("ctx_users", users);
        },
        async saveData() { this.persist(); },
        async addStamp() { this.persist(); return true; },
        async addActivity() { this.persist(); },
    };

    /* ---------- estado compartido ---------- */

    let backend = LocalBackend;
    const state = { user: null, data: null };
    let resolveReady;
    const ready = new Promise((r) => (resolveReady = r));

    function setState(user, data) {
        state.user = user;
        state.data = data;
        document.dispatchEvent(new CustomEvent("ctx:change"));
    }

    // firebase-backend.js llama a esto cuando hay configuración de Firebase
    async function useBackend(b) {
        backend = b;
        try { await b.init(); await refreshReward(); } catch (err) { console.error(err); }
        resolveReady();
    }

    // Sin Firebase configurado, se usa el modo local
    function boot() {
        const cfg = typeof FIREBASE_CONFIG !== "undefined" ? FIREBASE_CONFIG : null;
        if (cfg && cfg.apiKey) return; // firebase-backend.js tomará el control
        LocalBackend.init().then(resolveReady);
    }

    /* ---------- cuentas ---------- */

    async function register(input) {
        await backend.register(input);
        await activity("join", "se unió a Contexto");
        return applyPendingStamp().then(() => current());
    }
    async function login(input) {
        await backend.login(input);
        await refreshReward();
        await applyPendingStamp();
        return current();
    }
    async function loginWithGoogle() {
        if (!backend.loginWithGoogle) throw new Error("Iniciar con Google requiere Firebase.");
        await backend.loginWithGoogle();
        await applyPendingStamp();
        return current();
    }
    async function resetPassword(email) {
        if (!backend.resetPassword) throw new Error("Recuperar la contraseña requiere Firebase.");
        return backend.resetPassword(email);
    }
    function logout() { return backend.logout(); }
    function current() { return state.user ? { ...state.user } : null; }
    function data() { return state.data; }
    function mode() { return backend.mode; }

    async function updateProfile(changes) {
        if (!state.user) return;
        const fields = {
            name: String(changes.name ?? state.user.name).trim() || state.user.name,
            bio: String(changes.bio ?? state.user.bio ?? "").slice(0, 160),
        };
        Object.assign(state.user, fields);
        await backend.saveProfile(fields);
        document.dispatchEvent(new CustomEvent("ctx:change"));
    }

    function save() {
        if (!state.user) return Promise.resolve();
        const fields = {};
        DATA_FIELDS.forEach((k) => (fields[k] = state.data[k] ?? null));
        return backend.saveData(fields);
    }

    function activity(type, text, extra = {}) {
        if (!state.user) return Promise.resolve();
        const entry = { type, text, ts: Date.now(), ...extra };
        state.data.activity.unshift(entry);
        state.data.activity = state.data.activity.slice(0, 60);
        return backend.addActivity(entry);
    }

    /* ---------- reto y cartilla ---------- */

    function attemptsToday() {
        const t = today();
        if (!state.user) { const a = LocalBackend.read("ctx_guest_attempts", { date: "", n: 0 }); return a.date === t ? a.n : 0; }
        const a = state.data.attempts || {};
        return a.date === t ? a.n : 0;
    }
    function useAttempt() {
        const t = today();
        const n = attemptsToday() + 1;
        if (!state.user) { LocalBackend.write("ctx_guest_attempts", { date: t, n }); return n; }
        state.data.attempts = { date: t, n };
        save();
        return n;
    }
    const attemptsLeft = () => Math.max(0, MAX_ATTEMPTS - attemptsToday());
    const stampedToday = () => !!state.data && state.data.stamps.includes(today());

    function currentCardCount(d = state.data) {
        if (!d) return 0;
        return Math.min(d.stamps.length - (d.redeemedStamps || 0), LOYALTY.stamps);
    }

    // Registra una respuesta. Si es correcta y hay sesión, intenta sellar (1 vez al día).
    async function recordAnswer(question, correct) {
        if (!state.user) {
            if (correct) sessionStorage.setItem("ctx_pending_stamp", today());
            return { stamped: false, needsLogin: correct };
        }
        const d = state.data;
        if (correct) {
            d.correct += 1;
            if (!d.correctDays.includes(today())) d.correctDays.push(today());
            activity("correct", "acertó un reto", { claim: question.claim });
        } else {
            d.wrong += 1;
        }
        await save();
        return correct ? stampToday() : { stamped: false };
    }

    async function stampToday() {
        const d = state.data;
        if (!d) return { stamped: false, needsLogin: true };
        const t = today();
        if (d.stamps.includes(t)) return { stamped: false, already: true, count: currentCardCount() };
        if (d.pendingReward) return { stamped: false, full: true, count: currentCardCount() };

        // El servidor decide: si ya hay sello hoy, lo rechaza
        const ok = await backend.addStamp(dayNumber(t));
        if (!ok) {
            if (!d.stamps.includes(t)) d.stamps.push(t);
            return { stamped: false, already: true, count: currentCardCount() };
        }
        d.stamps.push(t);
        sessionStorage.removeItem("ctx_pending_stamp");
        const count = currentCardCount();
        let completed = false;
        if (count === LOYALTY.stamps) {
            completed = true;
            d.cardsCompleted = (d.cardsCompleted || 0) + 1;
            d.pendingReward = { since: Date.now(), code: null };
            await issueReward();
            await activity("card", `completó su cartilla y ganó ${LOYALTY.reward}`);
        } else {
            await activity("stamp", `ganó un sello (${count} de ${LOYALTY.stamps})`);
        }
        await save();
        return { stamped: true, count, completed };
    }

    // Registra el premio (en Firebase, el servidor verifica los 8 sellos)
    async function issueReward() {
        const d = state.data;
        if (!d || !d.pendingReward || d.pendingReward.code) return d?.pendingReward?.code || null;
        if (!backend.issueReward) {
            d.pendingReward.code = rewardCode();
            await save();
            return d.pendingReward.code;
        }
        const days = d.stamps.map(dayNumber).filter((n) => n > (d.lastRewardDay || 0)).sort((a, b) => a - b).slice(0, LOYALTY.stamps);
        for (let i = 0; i < 3; i++) {
            const code = rewardCode();
            const ok = await backend.issueReward(code, days, d.pendingReward);
            if (ok) {
                d.lastRewardDay = days[days.length - 1];
                d.pendingReward = { since: d.pendingReward.since, code };
                return code;
            }
        }
        d.pendingReward.error = true;
        return null;
    }

    // Si la caja ya entregó el premio, reinicia la cartilla
    async function refreshReward() {
        const d = state.data;
        if (!d || !d.pendingReward) return false;
        if (!d.pendingReward.code && backend.issueReward) { await issueReward(); return false; }
        if (!backend.getReward || !d.pendingReward.code) return false;
        const r = await backend.getReward(d.pendingReward.code).catch(() => null);
        if (r && r.status === "redeemed") {
            d.redeemedStamps = (d.redeemedStamps || 0) + LOYALTY.stamps;
            d.pendingReward = null;
            await activity("redeem", `canjeó su premio: ${LOYALTY.reward}`);
            await save();
            document.dispatchEvent(new CustomEvent("ctx:change"));
            return true;
        }
        return false;
    }

    /* ---------- caja (personal autorizado) ---------- */

    const needFirebase = () => { throw new Error("La validación en caja necesita Firebase conectado."); };
    const Staff = {
        isStaff: () => (backend.isStaff ? backend.isStaff() : Promise.resolve(false)),
        lookup: (code) => (backend.lookupReward ? backend.lookupReward(String(code).trim().toUpperCase()) : needFirebase()),
        confirm: (code) => (backend.confirmReward ? backend.confirmReward(String(code).trim().toUpperCase()) : needFirebase()),
    };

    // En modo local el cliente confirma por sí mismo (no hay servidor que valide)
    async function redeemReward() {
        const d = state.data;
        if (!d || !d.pendingReward) return;
        d.redeemedStamps = (d.redeemedStamps || 0) + LOYALTY.stamps;
        d.pendingReward = null;
        await activity("redeem", `canjeó su premio: ${LOYALTY.reward}`);
        await save();
    }

    function rewardCode() {
        const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        return Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
    }

    async function applyPendingStamp() {
        const pending = sessionStorage.getItem("ctx_pending_stamp");
        if (!pending || pending !== today() || !state.user) return null;
        const d = state.data;
        d.correct += 1;
        if (!d.correctDays.includes(today())) d.correctDays.push(today());
        await activity("correct", "acertó un reto");
        await save();
        return stampToday();
    }

    function streak(d = state.data) {
        if (!d || !d.correctDays.length) return 0;
        const set = new Set(d.correctDays);
        let day = set.has(today()) ? today() : addDays(today(), -1);
        let n = 0;
        while (set.has(day)) { n += 1; day = addDays(day, -1); }
        return n;
    }

    /* ---------- lectura ---------- */

    async function setReading(book) {
        const d = state.data; if (!d) return;
        d.reading = { id: book.id, title: book.title, author: book.author, color: book.color, total: book.pages, page: 0, started: Date.now() };
        await activity("book", `empezó a leer “${book.title}”`);
        await save();
    }
    async function updatePage(page, total) {
        const d = state.data; if (!d || !d.reading) return;
        const r = d.reading;
        r.total = Math.max(1, Math.round(Number(total) || r.total));
        r.page = Math.min(r.total, Math.max(0, Math.round(Number(page) || 0)));
        if (r.page >= r.total) {
            if (!d.finished.some((f) => f.id === r.id)) d.finished.unshift({ id: r.id, title: r.title, author: r.author, color: r.color, ts: Date.now() });
            await activity("finish", `terminó de leer “${r.title}”`);
        } else {
            await activity("page", `va en la página ${r.page} de “${r.title}”`, { bookId: r.id });
        }
        await save();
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
                    ? done.code
                        ? `<strong>¡Cartilla completa!</strong> Muestra este código en caja para canjear ${esc(LOYALTY.reward)}.`
                        : `<strong>¡Cartilla completa!</strong> Estamos registrando tu premio… si no aparece el código, revisa tu conexión y vuelve a abrir esta página.`
                    : `${count} de ${LOYALTY.stamps} sellos · Al completarla ganas <strong>${esc(LOYALTY.reward)}</strong> · 1 sello por día`}</p>
                ${done && done.code ? `<div class="reward-ticket"><div class="reward-qr" data-reward-qr="${esc(done.code)}" aria-hidden="true"></div><div><span>Código del premio</span><b class="reward-code">${esc(done.code)}</b></div></div>` : ""}
            </div>`;
        const qrBox = el.querySelector("[data-reward-qr]");
        if (qrBox) drawRewardQR(qrBox, qrBox.dataset.rewardQr);
    }

    // QR del premio: la caja lo escanea para validarlo
    function loadScript(src, globalName) {
        if (window[globalName]) return Promise.resolve(window[globalName]);
        return new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = src;
            s.onload = () => resolve(window[globalName]);
            s.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
            document.head.appendChild(s);
        });
    }
    function drawRewardQR(box, code) {
        loadScript("https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js", "qrcode").then((qrcode) => {
            const qr = qrcode(0, "M");
            qr.addData(`CTXPREMIO:${code}`);
            qr.make();
            box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
        }).catch(() => { box.remove(); });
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

    let scanHandler = null;
    async function openScanner(opts = {}) {
        scanHandler = typeof opts.onCode === "function" ? opts.onCode : null;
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
        scannerEl.querySelector(".scanner-top p").innerHTML = scanHandler
            ? "<strong>Escanear premio</strong> Apunta al QR que muestra el cliente"
            : "<strong>Escanéame</strong> Apunta al QR de tu taza o empaque";
        scannerEl.querySelector(".scanner-actions").hidden = !!scanHandler;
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
                    if (scanHandler) {
                        const handled = scanHandler(text);
                        if (handled) {
                            if (navigator.vibrate) navigator.vibrate(60);
                            closeScanner();
                            return;
                        }
                        msg.hidden = false;
                        msg.textContent = "Ese QR no es un premio de Contexto.";
                        rafId = requestAnimationFrame(tick);
                        return;
                    }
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

    document.addEventListener("ctx:change", renderChips);
    document.addEventListener("DOMContentLoaded", () => ready.then(renderChips));
    boot();

    return {
        LOYALTY, MAX_ATTEMPTS, esc, today, timeAgo, initials, ready, mode,
        register, login, loginWithGoogle, resetPassword, logout, current, updateProfile, data, save,
        attemptsToday, useAttempt, attemptsLeft, recordAnswer, stampToday, stampedToday,
        currentCardCount, redeemReward, streak, setReading, updatePage,
        renderCard, renderChips, openScanner, closeScanner, useBackend, refreshReward, Staff,
        // piezas internas que usa firebase-backend.js
        _internal: { setState, blankData, pickColor, validateRegistration, normUser, dayString, state, getBackend: () => backend },
    };
})();
