/* =========================================================
   Contexto — perfil, inicio de sesión y biblioteca virtual
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const esc = CTX.esc;
    const params = new URLSearchParams(location.search);

    function bookCover(b, cls = "book-cover") {
        return `<span class="${cls}" style="--bc:${b.color || "#1D5457"}"><b>${esc(b.title)}</b><i>${esc(b.author)}</i></span>`;
    }

    /* ---------- acceso ---------- */

    function showAuth(mode = "login") {
        $("authView").hidden = false;
        $("profileView").hidden = true;
        document.querySelectorAll("[data-auth-tab]").forEach((t) => {
            const on = t.dataset.authTab === mode;
            t.classList.toggle("on", on);
            t.setAttribute("aria-selected", String(on));
        });
        $("loginForm").hidden = mode !== "login";
        $("registerForm").hidden = mode !== "register";
        $("authError").hidden = true;
        $("authInfo").hidden = true;
        const fb = CTX.mode() === "firebase";
        $("regEmailWrap").hidden = !fb;
        $("regEmail").required = fb;
        $("loginIdLabel").textContent = fb ? "Correo" : "Usuario";
        $("loginUser").type = fb ? "email" : "text";
        $("loginUser").autocomplete = fb ? "email" : "username";
        $("googleBtn").hidden = !fb;
        $("authOr").hidden = !fb;
        $("forgotBtn").hidden = !fb || mode !== "login";
        $("authNote").textContent = fb
            ? "Tu cuenta está protegida con Firebase de Google: funciona en cualquier dispositivo."
            : "Por ahora tu cuenta se guarda solo en este dispositivo y navegador.";
    }

    document.querySelectorAll("[data-auth-tab]").forEach((t) => t.addEventListener("click", () => showAuth(t.dataset.authTab)));

    function authError(msg) { const e = $("authError"); e.textContent = msg; e.hidden = false; $("authInfo").hidden = true; }
    function busy(form, on) { form.querySelectorAll("button").forEach((b) => (b.disabled = on)); }

    function afterAuth(user) {
        CTX.renderChips();
        const back = params.get("volver");
        if (["reto", "biblioteca", "caja", "foro"].includes(back)) { location.href = `${back}.html`; return; }
        render();
        toast(`¡Hola, ${user.name.split(" ")[0]}!`);
    }

    $("loginForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        busy(e.target, true);
        try { afterAuth(await CTX.login({ id: $("loginUser").value, password: $("loginPass").value })); }
        catch (err) { authError(err.message); }
        finally { busy(e.target, false); }
    });
    $("registerForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        busy(e.target, true);
        try { afterAuth(await CTX.register({ name: $("regName").value, username: $("regUser").value, email: $("regEmail").value, password: $("regPass").value })); }
        catch (err) { authError(err.message); }
        finally { busy(e.target, false); }
    });
    $("googleBtn").addEventListener("click", async () => {
        try { afterAuth(await CTX.loginWithGoogle()); } catch (err) { authError(err.message); }
    });
    $("forgotBtn").addEventListener("click", async () => {
        const email = $("loginUser").value.trim();
        if (!email.includes("@")) { authError("Escribe tu correo arriba y vuelve a tocar “¿Olvidaste tu contraseña?”."); return; }
        try {
            await CTX.resetPassword(email);
            $("authError").hidden = true;
            $("authInfo").textContent = `Te enviamos un correo a ${email} para crear una nueva contraseña.`;
            $("authInfo").hidden = false;
        } catch (err) { authError(err.message); }
    });

    /* ---------- perfil ---------- */

    function render() {
        const me = CTX.current();
        if (!me) { showAuth(params.get("modo") === "registro" ? "register" : "login"); return; }
        $("authView").hidden = true;
        $("profileView").hidden = false;
        const d = CTX.data();

        $("pAvatar").textContent = CTX.initials(me.name);
        $("pAvatar").style.setProperty("--av", me.color);
        $("pName").textContent = me.name;
        $("pUser").textContent = `@${me.username}`;
        $("pBio").textContent = me.bio || "Cuéntanos qué te gusta leer o tu café favorito.";
        $("pBio").classList.toggle("muted", !me.bio);
        $("pSince").textContent = `Miembro desde ${new Date(me.created).toLocaleDateString("es-PE", { month: "long", year: "numeric" })}`;

        $("statStamps").textContent = CTX.currentCardCount(d);
        $("statStampsOf").textContent = `de ${CTX.LOYALTY.stamps}`;
        $("statCards").textContent = d.cardsCompleted;
        $("statCorrect").textContent = d.correct;
        $("statStreak").textContent = CTX.streak(d);

        CTX.renderCard($("cartilla"));
        $("cardActions").innerHTML = d.pendingReward
            ? CTX.mode() === "firebase"
                ? `<p class="card-note">Muestra el QR en caja. Cuando te entreguen el premio, tu cartilla se reinicia sola.</p><button type="button" class="btn btn-secondary" id="refreshReward">Ya me lo entregaron: actualizar</button>`
                : `<button type="button" class="btn btn-primary" id="redeemBtn">Ya canjeé mi premio: empezar nueva cartilla</button>`
            : CTX.stampedToday()
                ? `<p class="card-note">Ya ganaste tu sello de hoy. ¡Vuelve mañana!</p>`
                : `<button type="button" class="btn btn-primary" data-open-scanner>Escanear QR y ganar mi sello de hoy</button> <a class="btn btn-secondary" href="reto.html">Jugar sin QR</a>`;
        $("refreshReward")?.addEventListener("click", async () => {
            const done = await CTX.refreshReward();
            render();
            toast(done ? "¡Premio canjeado! Empezaste una cartilla nueva." : "Todavía no aparece como entregado en caja.");
        });
        $("redeemBtn")?.addEventListener("click", () => {
            if (confirm("¿Confirmas que ya canjeaste tu premio en caja? Se empezará una cartilla nueva.")) CTX.redeemReward().then(render);
        });

        renderReading(d);
        renderLibrary(d);
        renderFeed(me, d);
        renderPrivacy();
    }

    function renderReading(d) {
        const box = $("reading");
        const r = d.reading;
        if (!r) {
            box.innerHTML = `<p class="muted">Aún no eliges un libro. Escoge uno de la biblioteca de abajo y registra en qué página vas.</p>`;
            return;
        }
        const pct = Math.round((r.page / r.total) * 100);
        box.innerHTML = `
            <div class="reading-row">
                ${bookCover(r, "book-cover book-cover-lg")}
                <div class="reading-info">
                    <p class="reading-label">Leyendo ahora</p>
                    <h3>${esc(r.title)}</h3>
                    <p class="muted">${esc(r.author)}</p>
                    <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Avance de lectura">
                        <span style="width:${pct}%"></span>
                    </div>
                    <p class="progress-text"><strong>${pct}%</strong> · página ${r.page} de ${r.total}</p>
                    <form class="page-form" id="pageForm">
                        <label>Voy en la página <input type="number" id="pageInput" min="0" max="${r.total}" value="${r.page}" inputmode="numeric"></label>
                        <label>de <input type="number" id="totalInput" min="1" value="${r.total}" inputmode="numeric"></label>
                        <button type="submit" class="btn btn-primary">Guardar avance</button>
                    </form>
                </div>
            </div>`;
        $("pageForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const before = CTX.data().reading.page;
            await CTX.updatePage($("pageInput").value, $("totalInput").value);
            const after = CTX.data().reading;
            render();
            toast(after.page >= after.total ? `¡Terminaste “${after.title}”!` : after.page > before ? `+${after.page - before} páginas. ¡Sigue así!` : "Avance guardado");
        });
    }

    function renderLibrary(d) {
        const finished = new Set((d.finished || []).map((f) => f.id));
        $("library").innerHTML = BOOKS.map((b) => {
            const reading = d.reading && d.reading.id === b.id;
            return `<li class="lib-book${reading ? " is-reading" : ""}">
                ${bookCover(b)}
                <div class="lib-meta">
                    <h3>${esc(b.title)}</h3>
                    <p>${esc(b.author)}</p>
                    ${finished.has(b.id) ? `<span class="lib-badge">Leído ✓</span>` : ""}
                    ${reading ? `<span class="lib-badge on">Leyendo</span>` : `<button type="button" class="lib-btn" data-read="${b.id}">Empezar a leer</button>`}
                </div>
            </li>`;
        }).join("");
    }

    $("library").addEventListener("click", (e) => {
        const btn = e.target.closest("[data-read]");
        if (!btn) return;
        const book = BOOKS.find((b) => b.id === btn.dataset.read);
        const d = CTX.data();
        if (d.reading && d.reading.page < d.reading.total && !confirm(`¿Cambiar “${d.reading.title}” por “${book.title}”? Se guardará como nuevo libro en curso.`)) return;
        CTX.setReading(book).then(render);
        $("reading").scrollIntoView({ behavior: "smooth", block: "center" });
    });

    function renderFeed(me, d) {
        $("feed").innerHTML = d.activity.length ? d.activity.slice(0, 25).map((a) => `
            <li class="post t-${a.type}">
                <span class="avatar avatar-sm" style="--av:${me.color}">${esc(CTX.initials(me.name))}</span>
                <div>
                    <p><strong>${esc(me.name)}</strong> ${esc(a.text)}</p>
                    ${a.claim ? `<blockquote>“${esc(a.claim)}”</blockquote>` : ""}
                    <time>${CTX.timeAgo(a.ts)}</time>
                </div>
            </li>`).join("") : `<li class="muted">Tu actividad aparecerá aquí.</li>`;
    }

    /* ---------- mis datos (derechos de privacidad) ---------- */

    function renderPrivacy() {
        const me = CTX.current();
        if (!me) return;
        const msg = `Hola, Contexto. Quiero eliminar mi cuenta y mis datos. Mi usuario es @${me.username}${me.email ? ` y mi correo ${me.email}` : ""}.`;
        $("deleteRequest").href = `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(msg)}`;
        $("wipeLocal").hidden = CTX.mode() !== "local";
    }

    $("wipeLocal").addEventListener("click", async () => {
        const me = CTX.current();
        if (!me || !confirm("Se borrará tu cuenta, tu cartilla y tu actividad de este dispositivo. No se puede deshacer. ¿Continuar?")) return;
        try {
            const users = JSON.parse(localStorage.getItem("ctx_users") || "{}");
            delete users[me.username];
            localStorage.setItem("ctx_users", JSON.stringify(users));
            localStorage.removeItem(`ctx_data_${me.username}`);
        } catch { /* almacenamiento bloqueado */ }
        await CTX.logout();
        render();
        toast("Tus datos se borraron de este dispositivo");
    });

    /* ---------- editar y salir ---------- */

    $("editBtn").addEventListener("click", () => {
        const me = CTX.current();
        $("editName").value = me.name;
        $("editBio").value = me.bio || "";
        $("editDialog").showModal();
    });
    $("editForm").addEventListener("submit", (e) => {
        if (e.submitter && e.submitter.value === "cancel") return;
        CTX.updateProfile({ name: $("editName").value, bio: $("editBio").value }).then(render);
    });
    $("logoutBtn").addEventListener("click", () => CTX.logout().then(render));

    /* ---------- aviso ---------- */

    let toastT;
    function toast(text) {
        const el = $("toast");
        el.textContent = text;
        el.hidden = false;
        el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
        clearTimeout(toastT);
        toastT = setTimeout(() => (el.hidden = true), 2600);
    }

    CTX.ready.then(render);
})();
