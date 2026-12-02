// Modulo preventivo: tappe facoltative (+ aggiunge, × rimuove) e invio via email.
(() => {
  const MAX_TAPPE = 6;
  const form = document.getElementById("form-preventivo");
  const box = document.getElementById("tappe");
  if (!form || !box) return;

  const aggiorna = () => {
    box.querySelectorAll(".tappa.extra").forEach((riga, i) => {
      riga.querySelector(".t").textContent = `Tappa ${i + 2}`;
      riga.querySelector("input").name = `tappa${i + 2}`;
    });
    box.querySelector(".piu").disabled = box.querySelectorAll(".tappa").length >= MAX_TAPPE;
  };

  box.querySelector(".piu").addEventListener("click", () => {
    if (box.querySelectorAll(".tappa").length >= MAX_TAPPE) return;
    const riga = document.createElement("div");
    riga.className = "tappa extra";
    riga.innerHTML =
      '<label><span class="t"></span><input placeholder="Es. Sosta a Verona"></label>' +
      '<button type="button" class="meno" aria-label="Rimuovi questa tappa"><i class="fa-solid fa-xmark"></i></button>';
    box.appendChild(riga);
    aggiorna();
    riga.querySelector("input").focus();
  });

  box.addEventListener("click", (e) => {
    const meno = e.target.closest(".meno");
    if (!meno) return;
    meno.closest(".tappa").remove();
    aggiorna();
  });

  // Data: non si può scegliere un giorno passato.
  const data = form.querySelector('input[name="data"]');
  if (data) {
    const oggi = new Date();
    oggi.setMinutes(oggi.getMinutes() - oggi.getTimezoneOffset());
    data.min = oggi.toISOString().slice(0, 10);
  }

  // Invio: compone una mail leggibile (il "mailto" con text/plain di default esce illeggibile).
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
    const tappe = [...box.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    const [a, m, g] = v("data").split("-");
    const righe = [
      "Buongiorno, vorrei un preventivo per questo viaggio:",
      "",
      `Partenza: ${v("partenza")}`,
      `Destinazione: ${v("destinazione")}`,
      `Data: ${g}/${m}/${a}`,
      `Passeggeri: ${v("passeggeri")}`,
    ];
    if (tappe.length) righe.push(`Tappe: ${tappe.join(", ")}`);
    righe.push("", "Grazie.");
    const to = form.getAttribute("action").replace(/^mailto:/, "");
    location.href =
      `mailto:${to}?subject=${encodeURIComponent("Richiesta preventivo")}` +
      `&body=${encodeURIComponent(righe.join("\n"))}`;
  });
})();
