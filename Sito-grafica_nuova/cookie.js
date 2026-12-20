// Banner cookie conforme alle Linee guida del Garante Privacy (10/06/2021).
// - Nessun cookie non tecnico prima del consenso (la mappa Google parte solo dopo "Accetta").
// - La X chiude il banner e vale come rifiuto: si continua a navigare con i soli cookie tecnici.
// - Pulsanti "Accetta tutti" e "Rifiuta" con lo stesso peso grafico, "Personalizza" per scegliere.
// - Nessuna casella pre-selezionata, nessun consenso tramite scroll.
// - La scelta viene ricordata per 6 mesi, poi il banner viene riproposto.
// - Il consenso si può modificare o revocare in ogni momento dal link "Preferenze cookie".
(function () {
  var CHIAVE = "consenso-cookie";
  var VERSIONE = 1; // aumentala se aggiungi nuovi servizi: il banner verrà riproposto a tutti
  var DURATA_MS = 182 * 24 * 60 * 60 * 1000; // circa 6 mesi

  var CATEGORIE = [
    {
      id: "tecnici",
      nome: "Cookie tecnici",
      testo:
        "Necessari al funzionamento del sito e a ricordare la tua scelta sui cookie. Non richiedono consenso.",
      obbligatoria: true,
    },
    {
      id: "mappe",
      nome: "Contenuti di terze parti (Google Maps)",
      testo:
        "Mostra la mappa interattiva nella pagina dei contatti. Google può impostare propri cookie e ricevere il tuo indirizzo IP.",
    },
  ];

  // --- Lettura e salvataggio della scelta (con riserva su cookie tecnico) ---
  function leggi() {
    var raw = null;
    try { raw = localStorage.getItem(CHIAVE); } catch (e) {}
    if (!raw) {
      var m = document.cookie.match(new RegExp("(?:^|; )" + CHIAVE + "=([^;]*)"));
      if (m) raw = decodeURIComponent(m[1]);
    }
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (s.v !== VERSIONE) return null;
      if (Date.now() - new Date(s.data).getTime() > DURATA_MS) return null;
      return s;
    } catch (e) {
      return null;
    }
  }

  function salva(scelte) {
    var s = { v: VERSIONE, data: new Date().toISOString(), scelte: scelte };
    var raw = JSON.stringify(s);
    try { localStorage.setItem(CHIAVE, raw); } catch (e) {}
    document.cookie =
      CHIAVE + "=" + encodeURIComponent(raw) + "; max-age=" + Math.floor(DURATA_MS / 1000) +
      "; path=/; SameSite=Lax";
    var prima = stato;
    stato = s;
    chiudiBanner();
    chiudiPannello();
    // Se un consenso viene revocato, ricarico per togliere i contenuti già caricati
    if (prima && prima.scelte && CATEGORIE.some(function (c) { return prima.scelte[c.id] && !scelte[c.id]; })) {
      location.reload();
      return;
    }
    document.dispatchEvent(new CustomEvent("consenso-cambiato", { detail: scelte }));
  }

  function tutte(valore) {
    var o = {};
    CATEGORIE.forEach(function (c) { o[c.id] = c.obbligatoria ? true : valore; });
    return o;
  }

  var stato = leggi();

  // --- Banner ---
  var banner = null;
  function apriBanner() {
    if (banner) return;
    banner = document.createElement("div");
    banner.className = "cc-banner";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", "Informativa sui cookie");
    banner.innerHTML =
      '<button type="button" class="cc-x" aria-label="Chiudi e continua senza accettare">&times;</button>' +
      "<p><b>Questo sito usa cookie.</b> Usiamo cookie tecnici, necessari al funzionamento del sito. " +
      "Con il tuo consenso mostriamo anche la mappa di Google Maps, che usa cookie di terze parti. " +
      'Chiudendo questo avviso con la X continui senza cookie di terze parti. ' +
      '<a href="privacy.html#cookie">Leggi la cookie policy</a>.</p>' +
      '<div class="cc-azioni">' +
      '<button type="button" class="cc-btn cc-link" data-cc="personalizza">Personalizza</button>' +
      '<button type="button" class="cc-btn" data-cc="rifiuta">Rifiuta</button>' +
      '<button type="button" class="cc-btn" data-cc="accetta">Accetta tutti</button>' +
      "</div>";
    banner.addEventListener("click", function (e) {
      var t = e.target.closest("button");
      if (!t) return;
      if (t.classList.contains("cc-x")) salva(tutte(false));
      else if (t.dataset.cc === "accetta") salva(tutte(true));
      else if (t.dataset.cc === "rifiuta") salva(tutte(false));
      else if (t.dataset.cc === "personalizza") apriPannello();
    });
    document.body.appendChild(banner);
  }
  function chiudiBanner() {
    if (banner) { banner.remove(); banner = null; }
  }

  // --- Pannello preferenze ---
  var pannello = null;
  var ultimoFocus = null;
  function apriPannello() {
    if (pannello) return;
    ultimoFocus = document.activeElement;
    var correnti = (stato && stato.scelte) || tutte(false);
    pannello = document.createElement("div");
    pannello.className = "cc-sfondo";
    var righe = CATEGORIE.map(function (c) {
      var on = c.obbligatoria || correnti[c.id];
      return (
        '<div class="cc-cat"><label><span><b>' + c.nome + "</b><small>" + c.testo + "</small></span>" +
        '<input type="checkbox" name="' + c.id + '"' + (on ? " checked" : "") +
        (c.obbligatoria ? " disabled" : "") + ' /><i class="cc-switch" aria-hidden="true"></i></label></div>'
      );
    }).join("");
    pannello.innerHTML =
      '<div class="cc-pannello" role="dialog" aria-modal="true" aria-labelledby="cc-titolo">' +
      '<button type="button" class="cc-x" aria-label="Chiudi le preferenze">&times;</button>' +
      '<h2 id="cc-titolo">Preferenze cookie</h2>' +
      '<p>Scegli quali cookie consentire. Puoi cambiare idea in qualsiasi momento dal link "Preferenze cookie" in fondo alla pagina. ' +
      '<a href="privacy.html#cookie">Cookie policy</a></p>' +
      righe +
      '<div class="cc-azioni">' +
      '<button type="button" class="cc-btn" data-cc="rifiuta">Rifiuta tutti</button>' +
      '<button type="button" class="cc-btn" data-cc="salva">Salva le scelte</button>' +
      '<button type="button" class="cc-btn" data-cc="accetta">Accetta tutti</button>' +
      "</div></div>";
    pannello.addEventListener("click", function (e) {
      if (e.target === pannello) { chiudiPannello(); return; }
      var t = e.target.closest("button");
      if (!t) return;
      if (t.classList.contains("cc-x")) chiudiPannello();
      else if (t.dataset.cc === "accetta") salva(tutte(true));
      else if (t.dataset.cc === "rifiuta") salva(tutte(false));
      else if (t.dataset.cc === "salva") {
        var s = {};
        CATEGORIE.forEach(function (c) {
          s[c.id] = c.obbligatoria ? true : pannello.querySelector('input[name="' + c.id + '"]').checked;
        });
        salva(s);
      }
    });
    pannello.addEventListener("keydown", function (e) {
      if (e.key === "Escape") chiudiPannello();
    });
    document.body.appendChild(pannello);
    pannello.querySelector("h2").setAttribute("tabindex", "-1");
    pannello.querySelector("h2").focus();
  }
  function chiudiPannello() {
    if (!pannello) return;
    pannello.remove();
    pannello = null;
    if (ultimoFocus && ultimoFocus.focus) ultimoFocus.focus();
  }

  // --- API usata dalle pagine ---
  window.ConsensoCookie = {
    ha: function (categoria) { return !!(stato && stato.scelte && stato.scelte[categoria]); },
    concedi: function (categoria) {
      var s = (stato && stato.scelte) ? Object.assign({}, stato.scelte) : tutte(false);
      s[categoria] = true;
      salva(s);
    },
    apriPreferenze: apriPannello,
  };

  // Link "Preferenze cookie" (qualsiasi elemento con data-preferenze-cookie)
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-preferenze-cookie]");
    if (!t) return;
    e.preventDefault();
    apriPannello();
  });

  if (!stato) apriBanner();
})();
