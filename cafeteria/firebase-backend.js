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
        async addActivity(entry) {
            const clean = Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined));
            await F.addDoc(F.collection(db, "users", state.user.uid, "activity"), clean).catch((e) => console.error(e));
        },
    };

    await CTX.useBackend(backend);
}
