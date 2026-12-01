/* =========================================================
   Contexto — pantalla de caja: validar y entregar premios
   ========================================================= */

(() => {
    const $ = (id) => document.getElementById(id);
    const esc = CTX.esc;
    const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
    const history = [];
    let currentCode = null;

    const fmt = (d) => d ? d.toLocaleString("es-PE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

    function show(view) {
        ["cajaLocal", "cajaLogin", "cajaDenied", "cajaApp"].forEach((id) => ($(id).hidden = id !== view));
    }

    async function boot() {
        await CTX.ready;
        if (CTX.mode() !== "firebase") { show("cajaLocal"); return; }
        const me = CTX.current();
        if (!me) { show("cajaLogin"); return; }
        if (!(await CTX.Staff.isStaff())) {
            $("deniedUid").textContent = me.uid;
            show("cajaDenied");
            return;
        }
        $("cashierName").textContent = me.name;
        show("cajaApp");
        $("codeInput").focus();
    }

    function setResult(kind, html) {
        const box = $("result");
        box.className = `caja-result ${kind}`;
        box.innerHTML = html;
        box.hidden = false;
        box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop");
    }

    async function check(raw) {
        const code = String(raw || "").trim().toUpperCase().replace(/^CTXPREMIO:/, "");
        $("codeInput").value = code;
        currentCode = null;
        if (!CODE_RE.test(code)) {
            setResult("bad", `<h2>Código no válido</h2><p>Debe tener 6 caracteres (letras y números), por ejemplo <b>K7P2QX</b>.</p>`);
            return;
        }
        setResult("wait", `<p>Verificando <b>${esc(code)}</b>…</p>`);
        try {
            const r = await CTX.Staff.lookup(code);
            if (!r.found) {
                setResult("bad", `<h2>Este código no existe</h2><p>Revisa que esté bien escrito o pide al cliente que abra su perfil y muestre el QR.</p>`);
                return;
            }
            if (r.status === "redeemed") {
                setResult("used", `<h2>Este premio ya fue entregado</h2>
                    <p><b>${esc(r.name)}</b> (@${esc(r.username)}) lo canjeó el ${esc(fmt(r.redeemedAt))}.</p>
                    <p class="small">No lo entregues de nuevo.</p>`);
                return;
            }
            currentCode = code;
            setResult("ok", `<h2>Premio válido</h2>
                <div class="caja-person">
                    <span class="avatar" style="--av:#1D5457">${esc(CTX.initials(r.name))}</span>
                    <div><b>${esc(r.name)}</b><span>@${esc(r.username)}</span></div>
                </div>
                <dl class="caja-facts">
                    <div><dt>Premio</dt><dd>${esc(CTX.LOYALTY.reward)}</dd></div>
                    <div><dt>Sellos verificados</dt><dd>${r.days?.length || 0} de ${CTX.LOYALTY.stamps}</dd></div>
                    <div><dt>Cartilla completada</dt><dd>${esc(fmt(r.created))}</dd></div>
                </dl>
                <button type="button" class="btn btn-primary btn-block caja-confirm" id="confirmBtn">Entregar premio y marcarlo como usado</button>`);
            $("confirmBtn").addEventListener("click", confirm);
        } catch (err) {
            setResult("bad", `<h2>No se pudo verificar</h2><p>${esc(err.message)}</p>`);
        }
    }

    async function confirm() {
        if (!currentCode) return;
        const code = currentCode;
        const btn = $("confirmBtn");
        btn.disabled = true;
        btn.textContent = "Guardando…";
        try {
            await CTX.Staff.confirm(code);
            const name = $("result").querySelector(".caja-person b")?.textContent || "";
            setResult("done", `<h2>¡Premio entregado!</h2><p>Entrega <b>${esc(CTX.LOYALTY.reward)}</b> a ${esc(name)}. La cartilla del cliente se reiniciará automáticamente.</p>`);
            history.unshift({ code, name, at: new Date() });
            renderHistory();
            currentCode = null;
            $("codeInput").value = "";
            $("codeInput").focus();
        } catch (err) {
            setResult(err.code === "already-redeemed" ? "used" : "bad", `<h2>${err.code === "already-redeemed" ? "Este premio ya fue entregado" : "No se pudo guardar"}</h2><p>${esc(err.message)}</p>`);
        }
    }

    function renderHistory() {
        $("history").innerHTML = history.length
            ? history.map((h) => `<li><b>${esc(h.code)}</b><span>${esc(h.name)}</span><time>${h.at.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}</time></li>`).join("")
            : `<li class="muted">Aún no entregaste premios en esta sesión.</li>`;
    }

    $("codeForm").addEventListener("submit", (e) => { e.preventDefault(); check($("codeInput").value); });
    $("codeInput").addEventListener("input", (e) => {
        e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    });
    $("scanBtn").addEventListener("click", () => CTX.openScanner({
        onCode: (text) => {
            const m = /^CTXPREMIO:([A-HJ-NP-Z2-9]{6})$/.exec(String(text).trim());
            if (!m) return false;
            check(m[1]);
            return true;
        },
    }));
    $("cajaLogout").addEventListener("click", () => CTX.logout().then(boot));
    document.addEventListener("ctx:change", () => { if (!CTX.current()) boot(); });

    renderHistory();
    boot();
})();
