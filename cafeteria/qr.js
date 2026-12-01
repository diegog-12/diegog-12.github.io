/* =========================================================
   Contexto — QR imprimibles para cada producto
   ========================================================= */

(() => {
    const base = new URL("reto.html", location.href);
    const grid = document.getElementById("qrGrid");
    grid.innerHTML = PRODUCTS.map((p) => {
        const url = new URL(base);
        url.searchParams.set("p", p.id);
        const qr = qrcode(0, "M");
        qr.addData(url.href);
        qr.make();
        return `<figure class="qr-tag">
            <div class="qr-code">${qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true })}</div>
            <figcaption>
                <strong>Escanéame</strong>
                <span>${CTX.esc(p.name)}</span>
                <small>Acierta el reto y gana un sello</small>
            </figcaption>
        </figure>`;
    }).join("");
    document.getElementById("qrBase").textContent = base.href.replace(/reto\.html$/, "");
    document.getElementById("printBtn").addEventListener("click", () => window.print());
})();
