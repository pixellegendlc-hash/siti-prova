// Mappa Google: si carica subito se l'utente ha già accettato i cookie di terze parti
// (banner o preferenze). Altrimenti resta il riquadro con il pulsante "Mostra la mappa".
(function () {
  var box = document.getElementById("mappa");
  if (!box) return;
  var SRC = "https://maps.google.com/maps?q=Via+Provinciale+69,+24069+Cenate+Sopra+BG&output=embed";

  function carica() {
    if (!box || !box.isConnected) return;
    var f = document.createElement("iframe");
    f.className = "c-mappa";
    f.title = "Mappa: Autoservizi Bombardieri, Cenate Sopra";
    f.referrerPolicy = "no-referrer-when-downgrade";
    f.src = SRC;
    box.replaceWith(f);
    box = null;
  }

  var cc = window.ConsensoCookie;
  if (cc && cc.ha("mappe")) { carica(); return; }

  // Accettazione dal banner mentre si è sulla pagina: la mappa compare subito
  document.addEventListener("consenso-cambiato", function (e) {
    if (e.detail && e.detail.mappe) carica();
  });

  // Il pulsante nel riquadro vale come consenso specifico per Google Maps
  document.getElementById("carica-mappa").addEventListener("click", function () {
    if (cc) cc.concedi("mappe");
    else carica();
  });
})();
