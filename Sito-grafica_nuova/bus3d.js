// Pullman: interruttore Foto / Vista 3D. Il modello (≈5 MB) e la libreria
// si scaricano solo la prima volta che si apre la vista 3D.
(() => {
  const bFoto = document.getElementById("vedi-foto");
  const b3d = document.getElementById("vedi-3d");
  const pFoto = document.getElementById("panel-foto");
  const p3d = document.getElementById("panel-3d");
  const bus = document.getElementById("bus");
  const stato = document.getElementById("bus-stato");
  const viste = document.getElementById("bus-viste");
  if (!bFoto || !b3d || !bus) return;

  const MODELLO = "3d/pullman.glb";
  const LIBRERIA = "3d/model-viewer.min.js";
  // Il modello è compresso con meshopt: il decoder è in locale (di default
  // model-viewer lo scaricherebbe da un sito esterno).
  const DECODER = "3d/meshopt_decoder.js";
  let avviato = false;
  let angolo = "38deg 80deg";

  const mostra = (tre_d) => {
    pFoto.hidden = tre_d;
    p3d.hidden = !tre_d;
    bFoto.setAttribute("aria-pressed", String(!tre_d));
    b3d.setAttribute("aria-pressed", String(tre_d));
  };

  const inquadra = () => {
    if (!bus.clientWidth) return;
    bus.cameraTarget = "auto auto auto";
    bus.fieldOfView = "30deg";
    // schermi stretti: la camera si allontana per far stare tutto il pullman
    const largo = bus.clientWidth / bus.clientHeight > 1.7;
    const testa = Math.abs(parseFloat(angolo)) === 90;
    bus.cameraOrbit = `${angolo} ${testa ? "56%" : largo ? "66%" : "84%"}`;
  };

  const errore = () => {
    stato.textContent = "Non riesco a caricare il modello 3D. Ecco la foto del pullman.";
    mostra(false);
    avviato = false; // al prossimo clic riprova
    bus.removeAttribute("src");
  };

  const avvia = () => {
    if (avviato) return;
    avviato = true;
    stato.textContent = "Caricamento del modello 3D…";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      bus.removeAttribute("auto-rotate");
    }
    const parti = () => {
      bus.addEventListener("progress", (e) => {
        if (e.detail.totalProgress >= 1) stato.textContent = "";
      });
      bus.addEventListener("load", () => {
        stato.textContent = "";
        inquadra();
      }, { once: true });
      bus.addEventListener("error", errore, { once: true });
      const MV = customElements.get("model-viewer");
      if (MV && "meshoptDecoderLocation" in MV) MV.meshoptDecoderLocation = new URL(DECODER, location.href).href;
      bus.src = MODELLO;
    };
    if (customElements.get("model-viewer")) return parti();
    const s = document.createElement("script");
    s.type = "module";
    s.src = LIBRERIA;
    s.onload = () => customElements.whenDefined("model-viewer").then(parti);
    s.onerror = errore;
    document.head.appendChild(s);
  };

  bFoto.addEventListener("click", () => mostra(false));
  b3d.addEventListener("click", () => {
    mostra(true);
    avvia();
    inquadra();
  });

  viste.querySelectorAll("button").forEach((b) => {
    b.addEventListener("click", () => {
      angolo = b.dataset.angolo;
      viste.querySelectorAll("button").forEach((x) => x.classList.toggle("attiva", x === b));
      bus.removeAttribute("auto-rotate");
      if (bus.resetTurntableRotation) bus.resetTurntableRotation(0);
      inquadra();
    });
  });

  window.addEventListener("resize", inquadra);
})();
