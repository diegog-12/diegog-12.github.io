/* =========================================================
   Contexto — sala de chat de la comunidad (pestaña del chat)
   ========================================================= */

(() => {
    const panel = document.getElementById("chatPanel");
    if (!panel || !CTX.Community) return;
    const launcher = document.querySelector(".chat-launcher");
    const esc = CTX.esc;

    // Pestañas: Comunidad (sala en vivo) y Asistente (respuestas automáticas)
    const assistant = document.createElement("div");
    assistant.className = "chat-view chat-view-assistant";
    ["chat-log", "chat-chips", "chat-form"].forEach((cls) => { const el = panel.querySelector(`.${cls}`); if (el) assistant.appendChild(el); });

    const community = document.createElement("div");
    community.className = "chat-view chat-view-community";
    community.innerHTML = `
        <p class="cc-note" id="ccNote"></p>
        <div class="cc-log" id="ccLog" role="log" aria-live="polite" aria-label="Mensajes de la comunidad">
            <p class="cc-empty">Cargando mensajes…</p>
        </div>
        <p class="cc-error" id="ccError" role="alert" hidden></p>
        <form class="chat-form cc-form" id="ccForm">
            <input type="text" id="ccInput" placeholder="Escribe a la comunidad…" aria-label="Mensaje para la comunidad" maxlength="${CTX.Community.LIMITS.chat}" autocomplete="off">
            <button type="submit" class="chat-send" aria-label="Enviar" disabled><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
        </form>
        <div class="cc-login" id="ccLogin" hidden>
            <span>Inicia sesión para escribir en la sala.</span>
            <a class="btn btn-primary" href="perfil.html">Iniciar sesión</a>
        </div>`;

    const tabs = document.createElement("div");
    tabs.className = "chat-tabs";
    tabs.setAttribute("role", "tablist");
    tabs.innerHTML = `
        <button type="button" role="tab" data-tab="community" aria-selected="true">Comunidad <span class="cc-dot" hidden></span></button>
        <button type="button" role="tab" data-tab="assistant" aria-selected="false">Asistente</button>`;

    panel.querySelector(".chat-head").after(tabs);
    tabs.after(community, assistant);

    let tab = "community";
    function setTab(t) {
        tab = t;
        panel.dataset.chatTab = t;
        tabs.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === t)));
        community.hidden = t !== "community";
        assistant.hidden = t !== "assistant";
        if (t === "community") { tabs.querySelector(".cc-dot").hidden = true; scrollDown(true); }
    }
    tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });

    const log = community.querySelector("#ccLog");
    const form = community.querySelector("#ccForm");
    const input = community.querySelector("#ccInput");
    const sendBtn = form.querySelector(".chat-send");
    const errorEl = community.querySelector("#ccError");

    const time = (ms) => new Date(ms).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
    const day = (ms) => new Date(ms).toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
    const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    const scrollDown = (force) => { if (force || nearBottom()) log.scrollTop = log.scrollHeight; };

    function showError(msg) {
        errorEl.textContent = msg;
        errorEl.hidden = !msg;
        if (msg) { clearTimeout(showError.t); showError.t = setTimeout(() => (errorEl.hidden = true), 5000); }
    }

    let messages = [];
    const reported = new Set(); // mensajes que esta persona ya reportó
    let viewerIsStaff = false;
    let firstLoad = true;
    let lastSeenAt = 0;

    function render() {
        const me = CTX.current();
        const stick = nearBottom();
        if (!messages.length) {
            log.innerHTML = `<p class="cc-empty">Aún no hay mensajes. ¡Saluda a la comunidad!</p>`;
            return;
        }
        let lastDay = "";
        log.innerHTML = messages.map((m) => {
            const d = day(m.at);
            const sep = d !== lastDay ? `<p class="cc-day">${esc(d)}</p>` : "";
            lastDay = d;
            const mine = me && m.uid === me.uid;
            const actions = !me ? "" : mine
                ? `<button type="button" class="cc-act" data-act="delete" data-id="${esc(m.id)}">Borrar</button>`
                : viewerIsStaff
                    ? `<button type="button" class="cc-act" data-act="hide" data-id="${esc(m.id)}">Ocultar</button>`
                    : reported.has(m.id)
                        ? `<button type="button" class="cc-act" disabled>Reportado</button>`
                        : `<button type="button" class="cc-act" data-act="report" data-id="${esc(m.id)}">Reportar</button>`;
            return `${sep}<div class="cc-msg${mine ? " mine" : ""}${m.staff ? " staff" : ""}">
                ${mine ? "" : `<span class="avatar avatar-sm" style="--av:${esc(m.color || "#1D5457")}">${esc(CTX.initials(m.name))}</span>`}
                <div class="cc-bubble">
                    ${mine ? "" : `<p class="cc-who"><b>${esc(m.name)}</b>${m.staff ? `<span class="cc-staff">Contexto</span>` : ""} <span>@${esc(m.username)}</span></p>`}
                    <p class="cc-text">${esc(m.text)}</p>
                    <p class="cc-meta"><time>${time(m.at)}</time>${viewerIsStaff && m.reports ? ` · <span class="cc-reports">${m.reports} reporte${m.reports > 1 ? "s" : ""}</span>` : ""} ${actions}</p>
                </div>
            </div>`;
        }).join("");
        scrollDown(stick || firstLoad);
    }

    function onMessages(list) {
        const me = CTX.current();
        const newest = list.length ? list[list.length - 1].at : 0;
        const fromOthers = list.some((m) => m.at > lastSeenAt && (!me || m.uid !== me.uid));
        messages = list;
        render();
        if (!firstLoad && fromOthers) {
            const open = panel.classList.contains("open");
            if (!open) launcher?.classList.add("has-unread");
            if (open && tab !== "community") tabs.querySelector(".cc-dot").hidden = false;
        }
        lastSeenAt = Math.max(lastSeenAt, newest);
        firstLoad = false;
    }

    async function refreshViewer() {
        const me = CTX.current();
        viewerIsStaff = me ? await CTX.Community.isStaff() : false;
        form.hidden = !me;
        community.querySelector("#ccLogin").hidden = !!me;
        community.querySelector("#ccNote").textContent = CTX.Community.isLive()
            ? "Sala abierta para todos los comensales. Sé amable y respetuoso."
            : "Modo de prueba: por ahora los mensajes solo se ven en este dispositivo.";
        render();
    }

    input.addEventListener("input", () => (sendBtn.disabled = !input.value.trim()));
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = input.value;
        if (!text.trim()) return;
        sendBtn.disabled = true;
        input.disabled = true;
        try {
            await CTX.Community.sendChat(text);
            input.value = "";
            showError("");
            scrollDown(true);
        } catch (err2) {
            showError(err2.message);
        } finally {
            input.disabled = false;
            sendBtn.disabled = !input.value.trim();
            input.focus({ preventScroll: true });
        }
    });

    log.addEventListener("click", async (e) => {
        const b = e.target.closest(".cc-act");
        if (!b) return;
        const { act, id } = b.dataset;
        const ask = { delete: "¿Borrar tu mensaje?", hide: "¿Ocultar este mensaje para todos?", report: "¿Reportar este mensaje al personal de Contexto?" }[act];
        if (!confirm(ask)) return;
        try {
            if (act === "report") {
                try { await CTX.Community.reportChat(id); }
                catch (e2) { if (e2.code !== "dup") throw e2; }
                reported.add(id);
                showError("");
                render();
            }
            else await CTX.Community.hideChat(id);
        } catch (err2) { showError(err2.message); }
    });

    launcher?.addEventListener("click", () => { if (tab === "community") setTimeout(() => scrollDown(true), 60); });

    setTab("community");

    CTX.ready.then(() => {
        refreshViewer();
        CTX.Community.listenChat(onMessages, (e) => showError(e.message));
    });
    document.addEventListener("ctx:change", refreshViewer);
})();
