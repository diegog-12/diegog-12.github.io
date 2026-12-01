/* =========================================================
   Contexto — conexión con Firebase (Authentication + Firestore)
   Solo se activa si firebase-config.js tiene tu configuración.
   ========================================================= */

const cfg = typeof FIREBASE_CONFIG !== "undefined" ? FIREBASE_CONFIG : null;

if (cfg && cfg.apiKey && typeof CTX !== "undefined") {
    start().catch((err) => {
        console.error("Firebase no pudo iniciar:", err);
        CTX.useBackend({ mode: "error", init: async () => CTX._internal.setState(null, null),
            register: failing, login: failing, logout: async () => {}, saveProfile: failing, saveData: failing, addStamp: async () => false, addActivity: async () => {} });
    });
}

async function failing() { throw new Error("No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo."); }

async function start() {
    const V = "11.10.0";
    const [{ initializeApp }, A, F] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
        import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
    ]);
    const { setState, blankData, pickColor, validateRegistration, normUser, dayString, state } = CTX._internal;

    const app = initializeApp(cfg);
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    auth.languageCode = "es";

    // Para pruebas locales con el emulador: abre la web con ?emulador
    if (["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("emulador")) {
        A.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
        F.connectFirestoreEmulator(db, "127.0.0.1", 8080);
    }

    const userRef = (uid) => F.doc(db, "users", uid);
    const PROFILE_FIELDS = ["name", "username", "bio", "color", "created", "email"];

    const ERR = {
        "auth/email-already-in-use": "Ese correo ya tiene una cuenta. Inicia sesión.",
        "auth/invalid-email": "El correo no es válido.",
        "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
        "auth/invalid-credential": "Correo o contraseña incorrectos.",
        "auth/wrong-password": "Correo o contraseña incorrectos.",
        "auth/user-not-found": "Correo o contraseña incorrectos.",
        "auth/too-many-requests": "Demasiados intentos. Espera un momento e inténtalo de nuevo.",
        "auth/popup-closed-by-user": "Cerraste la ventana de Google antes de terminar.",
        "auth/network-request-failed": "Sin conexión. Revisa tu internet.",
        "permission-denied": "El servidor rechazó la operación.",
        "failed-precondition": "Estamos preparando el foro y el chat en el servidor. Vuelve a intentarlo en unos minutos.",
        "unavailable": "Sin conexión con el servidor. Revisa tu internet.",
    };
    const friendly = (err) => new Error(ERR[err?.code] || err?.message || "Ocurrió un error.");

    async function loadUser(fbUser) {
        const snap = await F.getDoc(userRef(fbUser.uid));
        if (!snap.exists()) return null;
        const p = snap.data();
        const [stampsSnap, actSnap] = await Promise.all([
            F.getDocs(F.collection(db, "users", fbUser.uid, "stamps")),
            F.getDocs(F.query(F.collection(db, "users", fbUser.uid, "activity"), F.orderBy("ts", "desc"), F.limit(60))),
        ]);
        const data = Object.assign(blankData(), {});
        ["correct", "wrong", "correctDays", "attempts", "reading", "finished", "redeemedStamps", "pendingReward", "cardsCompleted"].forEach((k) => { if (p[k] !== undefined && p[k] !== null) data[k] = p[k]; });
        data.stamps = stampsSnap.docs.map((d) => dayString(d.id)).sort();
        data.activity = actSnap.docs.map((d) => d.data());
        const user = { uid: fbUser.uid, email: fbUser.email || "" };
        PROFILE_FIELDS.forEach((k) => { if (p[k] !== undefined) user[k] = p[k]; });
        return { user, data };
    }

    // Crea el perfil (reserva el nombre de usuario de forma única)
    async function createProfile(fbUser, { name, username }) {
        let uname = normUser(username);
        for (let i = 0; i < 5; i++) {
            const taken = await F.getDoc(F.doc(db, "usernames", uname));
            if (!taken.exists()) break;
            if (i === 0 && username) throw new Error("Ese nombre de usuario ya está en uso. Prueba con otro.");
            uname = `${normUser(username).slice(0, 15)}${Math.floor(Math.random() * 9000 + 1000)}`;
        }
        await F.setDoc(F.doc(db, "usernames", uname), { uid: fbUser.uid });
        const profile = {
            name, username: uname, email: fbUser.email || "", bio: "", color: pickColor(uname), created: Date.now(),
            ...Object.fromEntries(Object.entries(blankData()).filter(([k]) => !["stamps", "activity"].includes(k))),
        };
        await F.setDoc(userRef(fbUser.uid), profile);
        return loadUser(fbUser);
    }

    const ms = (ts) => (ts && typeof ts.toMillis === "function" ? ts.toMillis() : Date.now());
    const toMsg = (d) => { const m = d.data(); return { id: d.id, uid: m.uid, name: m.name, username: m.username, color: m.color, staff: !!m.staff, text: m.text, at: ms(m.at), reports: m.reports || 0 }; };
    const toPost = (d) => { const p = d.data(); return { id: d.id, uid: p.uid, name: p.name, username: p.username, color: p.color, staff: !!p.staff, topic: p.topic, title: p.title, text: p.text, createdAt: ms(p.createdAt), likeCount: p.likeCount || 0, commentCount: p.commentCount || 0, reports: p.reports || 0 }; };
    const toComment = (d) => { const c = d.data(); return { id: d.id, uid: c.uid, name: c.name, username: c.username, color: c.color, staff: !!c.staff, text: c.text, createdAt: ms(c.createdAt) }; };
    // Un rechazo de las reglas al publicar casi siempre es el límite de frecuencia
    const communityError = (e) => {
        if (e && (e.code === "gone" || e.code === "dup")) return e;
        if (e && e.code === "permission-denied") return Object.assign(new Error("Espera unos segundos antes de volver a publicar."), { code: "rate" });
        return friendly(e);
    };

    let pendingProfile = null;

    const backend = {
        mode: "firebase",
        init() {
            return new Promise((resolve) => {
                let first = true;
                A.onAuthStateChanged(auth, async (fbUser) => {
                    try {
                        if (!fbUser) { setState(null, null); }
                        else {
                            let loaded = await loadUser(fbUser);
                            // Si el registro está en curso, register() crea el perfil
                            if (!loaded && pendingProfile) { if (first) { first = false; resolve(); } return; }
                            if (!loaded) {
                                // Primera vez con Google: se crea un usuario a partir del correo
                                const base = (fbUser.email || "lector").split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 15) || "lector";
                                loaded = await createProfile(fbUser, { name: fbUser.displayName || base, username: base.length >= 3 ? base : `${base}cafe` }).catch(async () =>
                                    createProfile(fbUser, { name: fbUser.displayName || base, username: `${base}${Date.now() % 10000}` }));
                            }
                            setState(loaded.user, loaded.data);
                        }
                    } catch (err) { console.error(err); setState(null, null); }
                    if (first) { first = false; resolve(); }
                });
            });
        },
        async register(input) {
            const v = validateRegistration(input, true);
            const free = await F.getDoc(F.doc(db, "usernames", v.username));
            if (free.exists()) throw new Error("Ese nombre de usuario ya está en uso. Prueba con otro.");
            pendingProfile = { name: v.name, username: v.username };
            try {
                const cred = await A.createUserWithEmailAndPassword(auth, v.email, v.password);
                await A.updateProfile(cred.user, { displayName: v.name }).catch(() => {});
                const loaded = (await loadUser(cred.user)) || (await createProfile(cred.user, pendingProfile));
                setState(loaded.user, loaded.data);
            } catch (err) { throw friendly(err); }
            finally { pendingProfile = null; }
        },
        async login({ id, password }) {
            const email = String(id || "").trim();
            if (!email.includes("@")) throw new Error("Ingresa el correo con el que te registraste.");
            try {
                const cred = await A.signInWithEmailAndPassword(auth, email, password);
                const loaded = await loadUser(cred.user);
                if (loaded) setState(loaded.user, loaded.data);
            } catch (err) { throw friendly(err); }
        },
        async loginWithGoogle() {
            try {
                // El perfil lo carga (o lo crea la primera vez) onAuthStateChanged
                const signedIn = new Promise((r) => {
                    const on = () => { if (state.user) { document.removeEventListener("ctx:change", on); r(); } };
                    document.addEventListener("ctx:change", on);
                });
                await A.signInWithPopup(auth, new A.GoogleAuthProvider());
                await signedIn;
            } catch (err) { throw friendly(err); }
        },
        async resetPassword(email) {
            try { await A.sendPasswordResetEmail(auth, String(email || "").trim()); } catch (err) { throw friendly(err); }
        },
        async logout() { await A.signOut(auth); setState(null, null); },
        async saveProfile(fields) { await F.updateDoc(userRef(state.user.uid), fields).catch((e) => console.error(e)); },
        async saveData(fields) { await F.updateDoc(userRef(state.user.uid), fields).catch((e) => console.error(e)); },
        // Crea el sello de hoy; si ya existe (o no es hoy según el servidor), las reglas lo rechazan
        async addStamp(dayNum) {
            try {
                await F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "users", state.user.uid, "stamps", String(dayNum));
                    const snap = await tx.get(ref);
                    if (snap.exists()) throw Object.assign(new Error("exists"), { code: "already-exists" });
                    tx.set(ref, { at: F.serverTimestamp() });
                });
                return true;
            } catch (err) {
                if (err.code !== "already-exists" && err.code !== "permission-denied") console.error(err);
                return false;
            }
        },
        // Premio: se crea junto con el avance de lastRewardDay (las reglas verifican los 8 sellos)
        async issueReward(code, days, pending) {
            try {
                const batch = F.writeBatch(db);
                batch.update(userRef(state.user.uid), { lastRewardDay: days[days.length - 1], pendingReward: { since: pending.since, code } });
                batch.set(F.doc(db, "rewards", code), {
                    uid: state.user.uid, username: state.user.username, name: state.user.name,
                    days, status: "pending", created: F.serverTimestamp(),
                });
                await batch.commit();
                return true;
            } catch (err) {
                console.error("No se pudo registrar el premio:", err);
                return false;
            }
        },
        async getReward(code) {
            const snap = await F.getDoc(F.doc(db, "rewards", code));
            return snap.exists() ? snap.data() : null;
        },
        async isStaff() {
            if (!state.user) return false;
            try { return (await F.getDoc(F.doc(db, "staff", state.user.uid))).exists(); } catch { return false; }
        },
        async lookupReward(code) {
            try {
                const snap = await F.getDoc(F.doc(db, "rewards", code));
                if (!snap.exists()) return { found: false };
                const r = snap.data();
                return { found: true, code, ...r, created: r.created?.toDate?.() || null, redeemedAt: r.redeemedAt?.toDate?.() || null };
            } catch (err) { throw friendly(err); }
        },
        async confirmReward(code) {
            try {
                return await F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "rewards", code);
                    const snap = await tx.get(ref);
                    if (!snap.exists()) throw Object.assign(new Error("Ese código no existe."), { code: "not-found" });
                    if (snap.data().status !== "pending") throw Object.assign(new Error("Este premio ya fue entregado."), { code: "already-redeemed" });
                    tx.update(ref, { status: "redeemed", redeemedAt: F.serverTimestamp(), redeemedBy: state.user.uid });
                    return true;
                });
            } catch (err) {
                if (err.code === "not-found" || err.code === "already-redeemed") throw err;
                throw friendly(err);
            }
        },
        // ---------- Comunidad: chat y foro (tiempo real) ----------
        community: {
            listenChat(cb, onError) {
                const qy = F.query(F.collection(db, "chat"), F.where("hidden", "==", false), F.orderBy("at", "desc"), F.limit(80));
                return F.onSnapshot(qy, (snap) => {
                    cb(snap.docs.map((d) => toMsg(d)).reverse());
                }, (err) => { console.error(err); onError && onError(friendly(err)); });
            },
            async sendChat(text) {
                const me = state.user;
                const staff = await backend.isStaff();
                const batch = F.writeBatch(db);
                batch.update(userRef(me.uid), { lastChatAt: F.serverTimestamp() });
                batch.set(F.doc(F.collection(db, "chat")), {
                    uid: me.uid, name: me.name, username: me.username, color: me.color || "", staff,
                    text, at: F.serverTimestamp(), hidden: false, reports: 0,
                });
                await batch.commit().catch((e) => { throw communityError(e); });
            },
            async hideChat(id) {
                await F.updateDoc(F.doc(db, "chat", id), { hidden: true }).catch((e) => { throw communityError(e); });
            },
            async reportChat(id) {
                await F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "chat", id);
                    const rep = F.doc(db, "chat", id, "reports", state.user.uid);
                    const [snap, mine] = await Promise.all([tx.get(ref), tx.get(rep)]);
                    if (!snap.exists()) throw Object.assign(new Error("Ese mensaje ya no está disponible."), { code: "gone" });
                    if (mine.exists()) throw Object.assign(new Error("Ya reportaste este mensaje."), { code: "dup" });
                    tx.set(rep, { at: F.serverTimestamp() });
                    tx.update(ref, { reports: (snap.data().reports || 0) + 1 });
                }).catch((e) => { throw communityError(e); });
            },
            listenPosts(topic, max, cb, onError) {
                const parts = [F.collection(db, "posts")];
                if (topic && topic !== "todos") parts.push(F.where("topic", "==", topic));
                parts.push(F.where("hidden", "==", false), F.orderBy("createdAt", "desc"), F.limit(max));
                return F.onSnapshot(F.query(...parts), (snap) => {
                    cb(snap.docs.map((d) => toPost(d)), snap.docs.length >= max);
                }, (err) => { console.error(err); onError && onError(friendly(err)); });
            },
            async createPost({ topic, title, text }) {
                const me = state.user;
                const staff = await backend.isStaff();
                const batch = F.writeBatch(db);
                batch.update(userRef(me.uid), { lastPostAt: F.serverTimestamp() });
                const ref = F.doc(F.collection(db, "posts"));
                batch.set(ref, {
                    uid: me.uid, name: me.name, username: me.username, color: me.color || "", staff,
                    topic, title, text, createdAt: F.serverTimestamp(), likeCount: 0, commentCount: 0, reports: 0, hidden: false,
                });
                await batch.commit().catch((e) => { throw communityError(e); });
                return ref.id;
            },
            async isLiked(postId) {
                if (!state.user) return false;
                const snap = await F.getDoc(F.doc(db, "posts", postId, "likes", state.user.uid)).catch(() => null);
                return !!snap && snap.exists();
            },
            async toggleLike(postId) {
                return F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "posts", postId);
                    const like = F.doc(db, "posts", postId, "likes", state.user.uid);
                    const [snap, mine] = await Promise.all([tx.get(ref), tx.get(like)]);
                    if (!snap.exists()) throw Object.assign(new Error("Esa publicación ya no está disponible."), { code: "gone" });
                    const count = snap.data().likeCount || 0;
                    if (mine.exists()) { tx.delete(like); tx.update(ref, { likeCount: count - 1 }); return false; }
                    tx.set(like, { at: F.serverTimestamp() });
                    tx.update(ref, { likeCount: count + 1 });
                    return true;
                }).catch((e) => { throw communityError(e); });
            },
            async reportPost(postId) {
                await F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "posts", postId);
                    const rep = F.doc(db, "posts", postId, "reports", state.user.uid);
                    const [snap, mine] = await Promise.all([tx.get(ref), tx.get(rep)]);
                    if (!snap.exists()) throw Object.assign(new Error("Esa publicación ya no está disponible."), { code: "gone" });
                    if (mine.exists()) throw Object.assign(new Error("Ya reportaste esta publicación."), { code: "dup" });
                    tx.set(rep, { at: F.serverTimestamp() });
                    tx.update(ref, { reports: (snap.data().reports || 0) + 1 });
                }).catch((e) => { throw communityError(e); });
            },
            async hidePost(postId) {
                await F.updateDoc(F.doc(db, "posts", postId), { hidden: true }).catch((e) => { throw communityError(e); });
            },
            listenComments(postId, cb, onError) {
                const qy = F.query(F.collection(db, "posts", postId, "comments"), F.where("hidden", "==", false), F.orderBy("createdAt", "asc"), F.limit(200));
                return F.onSnapshot(qy, (snap) => cb(snap.docs.map((d) => toComment(d))), (err) => { console.error(err); onError && onError(friendly(err)); });
            },
            async addComment(postId, text) {
                const me = state.user;
                const staff = await backend.isStaff();
                await F.runTransaction(db, async (tx) => {
                    const ref = F.doc(db, "posts", postId);
                    const snap = await tx.get(ref);
                    if (!snap.exists()) throw Object.assign(new Error("Esa publicación ya no está disponible."), { code: "gone" });
                    const cref = F.doc(F.collection(db, "posts", postId, "comments"));
                    tx.set(cref, {
                        uid: me.uid, name: me.name, username: me.username, color: me.color || "", staff,
                        text, createdAt: F.serverTimestamp(), hidden: false,
                    });
                    tx.update(ref, { commentCount: (snap.data().commentCount || 0) + 1, lastCommentId: cref.id });
                    tx.update(userRef(me.uid), { lastCommentAt: F.serverTimestamp() });
                }).catch((e) => { throw communityError(e); });
            },
            async hideComment(postId, cid) {
                await F.updateDoc(F.doc(db, "posts", postId, "comments", cid), { hidden: true }).catch((e) => { throw communityError(e); });
            },
        },

        async addActivity(entry) {
            const clean = Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined));
            await F.addDoc(F.collection(db, "users", state.user.uid, "activity"), clean).catch((e) => console.error(e));
        },
    };

    await CTX.useBackend(backend);
}
