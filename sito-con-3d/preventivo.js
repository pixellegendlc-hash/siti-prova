// Modulo preventivo: tappe facoltative (+ aggiunge, × rimuove).
// - Home: il form invia (GET) i dati alla pagina preventivo.html.
// - Pagina preventivo (data-invio="email"): riprende i dati dalla home e invia via email.
(() => {
  const MAX_TAPPE = 6;
  const form = document.getElementById("form-preventivo");
  const box = document.getElementById("tappe");
  if (!form || !box) return;
  const paginaCompleta = form.dataset.invio === "email";

  const aggiorna = () => {
    box.querySelectorAll(".tappa.extra").forEach((riga, i) => {
      riga.querySelector(".t").textContent = `Tappa ${i + 2}`;
      riga.querySelector("input").name = `tappa${i + 2}`;
    });
    box.querySelector(".piu").disabled = box.querySelectorAll(".tappa").length >= MAX_TAPPE;
  };

  const aggiungiTappa = (valore = "") => {
    const riga = document.createElement("div");
    riga.className = "tappa extra";
    riga.innerHTML =
      '<label><span class="t"></span><input placeholder="Es. Sosta a Verona"></label>' +
      '<button type="button" class="meno" aria-label="Rimuovi questa tappa"><i class="fa-solid fa-xmark"></i></button>';
    box.appendChild(riga);
    riga.querySelector("input").value = valore;
    aggiorna();
    return riga;
  };

  box.querySelector(".piu").addEventListener("click", () => {
    if (box.querySelectorAll(".tappa").length >= MAX_TAPPE) return;
    aggiungiTappa().querySelector("input").focus();
  });

  box.addEventListener("click", (e) => {
    const meno = e.target.closest(".meno");
    if (!meno) return;
    meno.closest(".tappa").remove();
    aggiorna();
  });

  // Date: non si può scegliere un giorno passato; il ritorno non precede l'andata.
  const data = form.elements["data"];
  const ritorno = form.elements["ritorno"];
  if (data) {
    const oggi = new Date();
    oggi.setMinutes(oggi.getMinutes() - oggi.getTimezoneOffset());
    data.min = oggi.toISOString().slice(0, 10);
  }
  const allineaRitorno = () => {
    if (!data || !ritorno) return;
    ritorno.min = data.value || data.min;
    if (ritorno.value && ritorno.value < ritorno.min) ritorno.value = "";
  };
  if (data && ritorno) data.addEventListener("change", allineaRitorno);

  // --- Avvisi di errore personalizzati (al posto dei fumetti del browser) ---
  form.noValidate = true;
  const campi = () => [...form.querySelectorAll("input, select, textarea")];
  const contenitore = (el) => el.closest("label") || el.parentNode;
  const pulisci = (el) => {
    el.classList.remove("campo-errore");
    el.removeAttribute("aria-invalid");
    contenitore(el).querySelectorAll(".errore").forEach((x) => x.remove());
  };
  const testoErrore = (el) => {
    const v = el.validity;
    if (el.type === "checkbox") return "Per procedere devi accettare il consenso al trattamento dei dati.";
    if (v.valueMissing) return el.tagName === "SELECT" ? "Scegli un’opzione." : "Compila questo campo.";
    if (v.patternMismatch || v.typeMismatch) return el.dataset.errore || "Controlla questo campo.";
    if (v.rangeUnderflow || v.rangeOverflow) {
      if (el.type === "number") return `Inserisci un numero di passeggeri da ${el.min} a ${el.max}.`;
      return el.name === "ritorno"
        ? "Il ritorno non può essere prima dell’andata."
        : "Scegli una data da oggi in poi.";
    }
    return el.validationMessage;
  };
  const mostra = (el) => {
    pulisci(el);
    el.classList.add("campo-errore");
    el.setAttribute("aria-invalid", "true");
    const s = document.createElement("span");
    s.className = "errore";
    s.setAttribute("role", "alert");
    s.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i>';
    s.appendChild(document.createTextNode(testoErrore(el)));
    contenitore(el).appendChild(s);
  };
  const rivaluta = (e) => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("campo-errore")) return;
    if (el.checkValidity()) pulisci(el);
    else mostra(el);
  };
  form.addEventListener("input", rivaluta);
  form.addEventListener("change", rivaluta);
  form.addEventListener("submit", (e) => {
    const nonValidi = campi().filter((el) => el.willValidate && !el.checkValidity());
    campi().forEach(pulisci);
    if (!nonValidi.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    nonValidi.forEach(mostra);
    nonValidi[0].focus();
    nonValidi[0].scrollIntoView({ block: "center", behavior: "smooth" });
  });

  if (!paginaCompleta) return;

  // --- Riporta i dati inseriti nella home ---
  const params = new URLSearchParams(location.search);
  let riportati = false;
  ["partenza", "destinazione", "data", "passeggeri"].forEach((n) => {
    const val = (params.get(n) || "").trim();
    if (val && form.elements[n]) {
      form.elements[n].value = val;
      riportati = true;
    }
  });
  const tappe = [...params.entries()]
    .filter(([k, v]) => /^tappa\d+$/.test(k) && v.trim())
    .sort((a, b) => parseInt(a[0].slice(5), 10) - parseInt(b[0].slice(5), 10))
    .map(([, v]) => v.trim())
    .slice(0, MAX_TAPPE);
  tappe.forEach((t, i) => {
    if (i === 0) box.querySelector("input").value = t;
    else aggiungiTappa(t);
  });
  if (tappe.length) riportati = true;
  allineaRitorno();
  if (riportati) document.getElementById("p-prefill").hidden = false;

  // --- Invio: compone una mail leggibile ---
  const fmt = (iso) => {
    const [a, m, g] = iso.split("-");
    return `${g}/${m}/${a}`;
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
    const elenco = [...box.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    const righe = [
      "Buongiorno, vorrei un preventivo per questo viaggio:",
      "",
      `Partenza: ${v("partenza")}`,
      `Destinazione: ${v("destinazione")}`,
      `Data di andata: ${fmt(v("data"))}`,
    ];
    if (v("ritorno")) righe.push(`Data di ritorno: ${fmt(v("ritorno"))}`);
    righe.push(`Passeggeri: ${v("passeggeri")}`);
    if (v("servizio")) righe.push(`Tipo di servizio: ${v("servizio")}`);
    if (elenco.length) righe.push(`Tappe: ${elenco.join(", ")}`);
    if (v("note")) righe.push("", `Note: ${v("note")}`);
    righe.push(
      "",
      "I miei dati:",
      `Nome e cognome: ${v("nome")} ${v("cognome")}`,
      `Email: ${v("email")}`,
      `Telefono: ${v("telefono")}`,
      "",
      "Grazie."
    );
    const to = form.getAttribute("action").replace(/^mailto:/, "");
    document.getElementById("p-ok").hidden = false;
    location.href =
      `mailto:${to}?subject=${encodeURIComponent("Richiesta preventivo")}` +
      `&body=${encodeURIComponent(righe.join("\n"))}`;
  });
})();
