// Transizione di pagina: fumo + pullman.
// - Quando il sito si apre (o si arriva da un'altra pagina) il verde petrolio è pieno di fumo;
//   il pullman 3D lo attraversa da sinistra a destra e il fumo si apre al suo passaggio.
// - Quando si clicca un link verso un'altra pagina il fumo si richiude e poi si naviga.
// Regola: senza pullman non c'è nemmeno il fumo. Se l'immagine non si carica (o con
// "riduci animazioni") la pagina compare normalmente.
(() => {
  "use strict";
  const html = document.documentElement;
  const sblocca = () => html.classList.remove("tr-attesa");

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    sblocca();
    return;
  }

  const IMMAGINE = "img/pullman-1.webp"; // pullman di fianco, sfondo trasparente, muso a destra
  const ASPETTO = 1173 / 367;
  const TEAL = "#0b3b40";
  const ATTESA_MIN = 120; // ms di strato verde prima che il pullman parta
  const DURATA_COPRI = 560; // ms per richiudere il fumo prima di cambiare pagina

  const rnd = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const limita = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (p) => 0.6 * p + 0.4 * (0.5 - 0.5 * Math.cos(Math.PI * p));

  // ---------- sprite di fumo (nuvolette irregolari) ----------
  const sprite = (rgb) => {
    const s = 256;
    const c = document.createElement("canvas");
    c.width = c.height = s;
    const g = c.getContext("2d");
    for (let i = 0; i < 18; i++) {
      const r = s * rnd(0.1, 0.22);
      const a = rnd(Math.PI * 2);
      const d = rnd(s * 0.22);
      const x = s / 2 + Math.cos(a) * d;
      const y = s / 2 + Math.sin(a) * d * 0.8;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},0.32)`);
      gr.addColorStop(0.45, `rgba(${rgb},0.14)`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    }
    return c;
  };
  const serie = (rgb, n) => Array.from({ length: n }, () => sprite(rgb));
  let S = null;
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // ---------- DOM e misure ----------
  let tr, cover, fumo, busBox, ctxC, ctxF;
  let W = 0, H = 0, Wb = 0, Wm = 0, Hm = 0, yTop = 0;
  let K = 0.5; // il fumo è morbido: si disegna a risoluzione ridotta
  let piccolo = false; // telefoni e schermi piccoli: animazione più leggera
  let mv = null, mvPronto = false, mvFallito = false, busOk = false;
  let raf = 0, fase = "", t0 = 0, tp = 0, ultimo = 0, sfumato = false, occupato = false;
  let particelle = [];

  const costruisci = () => {
    S = null;
    tr = document.createElement("div");
    tr.className = "tr";
    tr.setAttribute("aria-hidden", "true");
    cover = document.createElement("canvas");
    busBox = document.createElement("div");
    busBox.className = "tr-bus";
    fumo = document.createElement("canvas");
    tr.append(cover, busBox, fumo);
    document.body.appendChild(tr);
    ctxC = cover.getContext("2d");
    ctxF = fumo.getContext("2d");
    const ferma = (e) => e.preventDefault();
    tr.addEventListener("wheel", ferma, { passive: false });
    tr.addEventListener("touchmove", ferma, { passive: false });
  };

  // Va chiamata con l'overlay già visibile (".on"), così le misure sono quelle reali.
  const misure = () => {
    W = tr.clientWidth || window.innerWidth;
    H = tr.clientHeight || window.innerHeight;
    piccolo = Math.min(W, H) < 700;
    K = piccolo ? 0.35 : 0.5;
    cover.width = fumo.width = Math.ceil(W * K);
    cover.height = fumo.height = Math.ceil(H * K);
    ctxC.setTransform(K, 0, 0, K, 0, 0);
    ctxF.setTransform(K, 0, 0, K, 0, 0);
    Wb = piccolo ? W * 0.9 : limita(W * 0.62, 340, 1000); // larghezza del pullman sullo schermo
    Wm = Wb;
    Hm = Wb / ASPETTO;
    yTop = H * 0.5 - Hm / 2;
    busBox.style.width = `${Wm}px`;
    busBox.style.height = `${Hm}px`;
    busBox.style.transform = `translate3d(${-Wm - 20}px, ${yTop}px, 0)`;
  };

  // Le sprite si preparano solo quando serve davvero il fumo (cioè quando il pullman c'è).
  const prepara = () => {
    if (S) return;
    const n = piccolo ? 3 : 5;
    S = { chiaro: serie("205,228,226", n), medio: serie("150,195,192", n), teal: serie("30,120,125", n), scuro: serie("4,30,34", n) };
  };

  const piatto = () => {
    ctxC.globalCompositeOperation = "source-over";
    ctxC.globalAlpha = 1;
    ctxC.fillStyle = TEAL;
    ctxC.fillRect(0, 0, W, H);
  };

  // Corpo del fumo: verde petrolio pieno, con chiazze più chiare e più scure.
  const texture = () => {
    prepara();
    piatto();
    const m = Math.max(W, H);
    const n = piccolo ? 36 : 60;
    for (let i = 0; i < n; i++) {
      const r = rnd(0.18, 0.5) * m;
      ctxC.globalAlpha = rnd(0.1, 0.28);
      const spr = pick(Math.random() < 0.5 ? S.teal : S.scuro);
      ctxC.drawImage(spr, rnd(W) - r, rnd(H) - r, r * 2, r * 2);
    }
    ctxC.globalAlpha = 1;
  };

  // ---------- fumo che si muove ----------
  const nuvola = (x, y, o = {}) => {
    if (particelle.length > (piccolo ? 80 : 170)) return;
    particelle.push({
      x, y,
      vx: o.vx ?? rnd(-20, 20),
      vy: o.vy ?? rnd(-60, -15),
      r0: o.r0 ?? 60,
      r1: o.r1 ?? 220,
      life: o.life ?? 1500,
      age: 0,
      a: o.a ?? 0.5,
      spr: pick(S.chiaro),
    });
  };

  const disegnaFumo = (dt) => {
    ctxF.clearRect(0, 0, W, H);
    particelle = particelle.filter((p) => (p.age += dt) < p.life);
    for (const p of particelle) {
      const k = p.age / p.life;
      const r = p.r0 + (p.r1 - p.r0) * k;
      p.x += (p.vx * dt) / 1000;
      p.y += (p.vy * dt) / 1000;
      ctxF.globalAlpha = p.a * (k < 0.15 ? k / 0.15 : (1 - k) / 0.85);
      ctxF.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctxF.globalAlpha = 1;
  };

  const cancella = (x, y, r, a) => {
    ctxC.globalCompositeOperation = "destination-out";
    ctxC.globalAlpha = a;
    ctxC.drawImage(pick(S.chiaro), x - r, y - r, r * 2, r * 2);
    ctxC.globalCompositeOperation = "source-over";
    ctxC.globalAlpha = 1;
  };

  const sfuma = (ms, curva = "ease-in") => {
    if (sfumato) return;
    sfumato = true;
    cover.style.transition = `opacity ${ms}ms ${curva}`;
    cover.style.opacity = "0";
  };

  // ---------- ciclo di animazione ----------
  const ciclo = (ts) => {
    const dt = Math.min(50, ts - (ultimo || ts));
    ultimo = ts;
    const now = ts;
    const attesaMax = piccolo ? 2000 : 2500;
    const durata = piccolo ? 1500 : 1900;

    if (fase === "attesa") {
      // solo lo strato verde, senza fumo: se il pullman non arriva non si vede nessun effetto
      if ((mvPronto && now - t0 > ATTESA_MIN) || mvFallito || now - t0 > attesaMax) {
        tp = now;
        if (mvPronto) {
          fase = "passa";
          busOk = true;
          texture();
        } else {
          fase = "senza-bus";
          sfuma(250, "ease-out"); // dissolvenza semplice, niente fumo
        }
      }
    } else if (fase === "passa") {
      const p = limita((now - tp) / durata, 0, 1);
      const xl = -Wm + (W + Wm) * ease(p);
      const bob = Math.sin(now / 90) * 1.5;
      busBox.style.transform = `translate3d(${xl}px, ${yTop + bob}px, 0)`;
      const cx = xl + Wm / 2;
      const cy = yTop + Hm / 2;
      const retro = cx - Wb / 2;
      const muso = cx + Wb / 2;
      // il pullman "scava" un varco nel fumo, che si allarga dietro di lui
      for (let i = 0; i < (piccolo ? 1 : 2); i++) {
        cancella(rnd(retro - Wb * 0.2, muso), cy + rnd(-0.5, 0.5) * Wb * 0.4, rnd(0.2, 0.36) * Wb, 0.5);
        cancella(retro - rnd(0, 0.7) * Wb, cy + rnd(-0.9, 0.9) * Wb * 0.4, rnd(0.25, 0.45) * Wb, 0.4);
      }
      // fumo che il pullman si lascia alle spalle
      if (p < 0.97) {
        const n = Math.max(1, Math.round(dt / (piccolo ? 22 : 12)));
        for (let i = 0; i < n; i++) {
          nuvola(retro + rnd(-0.05, 0.2) * Wb, cy + rnd(-0.05, 0.4) * Wb * 0.4, {
            vx: rnd(-70, -10), vy: rnd(-55, 10), r0: 40, r1: rnd(150, 230), life: rnd(1000, 1500), a: 0.55,
          });
        }
      }
      if (p > 0.3) sfuma(1100);
      if (p >= 1) fase = "chiusura";
    } else if (fase === "chiusura") {
      if (now - tp > durata + 900) {
        fine();
        return;
      }
    } else if (fase === "senza-bus") {
      if (now - tp > 300) {
        fine();
        return;
      }
    } else if (fase === "copre") {
      const n = Math.max(1, Math.round(dt / (piccolo ? 18 : 10)));
      for (let i = 0; i < n; i++) nuvola(rnd(W), rnd(H * 0.25, H * 1.05), { r0: 80, r1: 260, life: 900, a: 0.4, vy: rnd(-120, -40) });
    }

    if (S) disegnaFumo(dt);
    raf = requestAnimationFrame(ciclo);
  };

  const fine = () => {
    cancelAnimationFrame(raf);
    particelle = [];
    tr.classList.remove("on");
    ctxF.clearRect(0, 0, W, H);
    if (mv) {
      mv.remove();
      mv = null;
    }
    fase = "";
  };

  // ---------- immagine del pullman ----------
  const caricaBus = () => {
    mv = new Image();
    mv.alt = "";
    mv.decoding = "async";
    mv.draggable = false;
    busBox.appendChild(mv);
    mv.src = IMMAGINE;
    mv.decode().then(
      () => (mvPronto = true),
      () => (mvFallito = true)
    );
  };

  // ---------- entrata: il pullman attraversa il fumo ----------
  const arrivo = () => {
    cancelAnimationFrame(raf);
    mvPronto = mvFallito = sfumato = false;
    particelle = [];
    tr.classList.add("on");
    misure();
    piatto(); // solo verde pieno finché non si sa se il pullman c'è
    cover.style.transition = "none";
    cover.style.opacity = "1";
    sblocca(); // lo strato di attesa nell'<head> non serve più: ora copre il canvas
    fase = "attesa";
    t0 = performance.now();
    ultimo = 0;
    caricaBus();
    raf = requestAnimationFrame(ciclo);
  };

  // ---------- uscita: il fumo si richiude, poi si cambia pagina ----------
  const copri = (vai) => {
    occupato = true;
    cancelAnimationFrame(raf);
    particelle = [];
    if (mv) {
      mv.remove();
      mv = null;
    }
    tr.classList.add("on");
    misure();
    texture();
    sfumato = false;
    cover.style.transition = "none";
    cover.style.opacity = "0";
    void cover.offsetWidth;
    cover.style.transition = `opacity ${DURATA_COPRI}ms ease-in`;
    cover.style.opacity = "1";
    fase = "copre";
    ultimo = 0;
    raf = requestAnimationFrame(ciclo);
    setTimeout(vai, DURATA_COPRI + 40);
  };

  const stessaPagina = (u) => u.pathname === location.pathname && u.search === location.search;

  document.addEventListener("click", (e) => {
    if (!busOk || occupato) return; // senza pullman: navigazione normale, nessun fumo
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    let u;
    try {
      u = new URL(a.href, location.href);
    } catch (_) {
      return;
    }
    if (!/^(https?|file):$/.test(u.protocol)) return; // mailto:, tel: ...
    if (u.protocol !== location.protocol || u.host !== location.host) return; // altri siti (WhatsApp ...)
    if (stessaPagina(u)) return; // ancora sulla stessa pagina: lo scorrimento normale
    e.preventDefault();
    copri(() => (location.href = u.href));
  });

  // Il modulo della home invia i dati a preventivo.html: transizione anche lì.
  document.addEventListener("submit", (e) => {
    if (!busOk || occupato) return;
    const f = e.target;
    if (e.defaultPrevented || !(f instanceof HTMLFormElement)) return;
    if ((f.getAttribute("action") || "").startsWith("mailto:")) return;
    e.preventDefault();
    copri(() => f.submit());
  });

  // Tasto "indietro" del browser: la pagina torna dalla cache già pronta, senza fumo.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    occupato = false;
    if (tr) fine();
    sblocca();
  });

  costruisci();
  arrivo();
})();
