/* Diaporama plein écran pour les pages de storyboard.
   Une page l'active avec <script src=".../diaporama.js" defer></script> : rien d'autre à faire.
   Il prend toutes les images de la page, dans l'ordre, avec le titre du plan et sa ligne « Son ».

   Avancer : glisser l'image vers la gauche (comme une page qu'on tourne), flèche droite, espace, bouton de droite.
   Reculer : glisser vers la droite, flèche gauche, bouton de gauche.
   Toucher l'image masque ou montre la légende. Échap, la croix ou « retour » ferment. */
(function () {
  "use strict";

  const CSS = `
.diapo-ouvrir{display:inline-flex;align-items:center;gap:.5em;margin:.2em 0 1em;padding:.6em 1.1em;font:inherit;color:#fff;background:#7a1f1f;border:0;border-radius:4px;cursor:pointer}
.diapo-ouvrir:hover{background:#932a2a}
.diapo-ouvrir:focus-visible,.diapo button:focus-visible,img.diapo-image:focus-visible{outline:3px solid #d9a441;outline-offset:2px}
img.diapo-image{cursor:zoom-in}
.diapo[hidden]{display:none}
.diapo{position:fixed;inset:0;z-index:9999;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#0c0a09;color:#f4efe6;overflow:hidden;font-family:Georgia,serif}
.diapo::backdrop{background:#0c0a09}
.diapo-piste{display:flex;width:100%;height:100%;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;overscroll-behavior:contain;scrollbar-width:none;outline:0}
.diapo-piste::-webkit-scrollbar{display:none}
.diapo-vue{flex:0 0 100%;width:100%;height:100%;scroll-snap-align:center;scroll-snap-stop:always;display:flex;align-items:center;justify-content:center}
.diapo-vue img{width:100%;height:100%;object-fit:contain;border:0;box-shadow:none;margin:0;user-select:none;-webkit-user-select:none;-webkit-user-drag:none}
.diapo-legende{position:absolute;left:0;right:0;bottom:0;padding:3.5em max(1.2em,env(safe-area-inset-right)) calc(.9em + env(safe-area-inset-bottom)) max(1.2em,env(safe-area-inset-left));background:linear-gradient(transparent,rgba(8,6,5,.82));text-align:center;line-height:1.4;pointer-events:none;transition:opacity .25s}
.diapo-titre{font-size:1.15em}
.diapo-son{margin-top:.15em;font-style:italic;color:#d8cfc0}
.diapo button{position:absolute;display:flex;align-items:center;justify-content:center;width:3rem;height:3rem;padding:0;border:0;border-radius:50%;background:rgba(12,10,9,.55);color:#f4efe6;cursor:pointer;transition:opacity .25s}
.diapo button:hover{background:rgba(122,31,31,.9)}
.diapo button[disabled]{visibility:hidden}
.diapo svg{width:1.5rem;height:1.5rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.diapo-avant{left:max(.8rem,env(safe-area-inset-left));top:calc(50% - 1.5rem)}
.diapo-apres{right:max(.8rem,env(safe-area-inset-right));top:calc(50% - 1.5rem)}
.diapo-fermer{right:max(.8rem,env(safe-area-inset-right));top:max(.8rem,env(safe-area-inset-top))}
.diapo-compte{position:absolute;left:max(1.2rem,env(safe-area-inset-left));top:max(1.35rem,env(safe-area-inset-top));font-variant-numeric:tabular-nums;text-shadow:0 1px 3px #000;transition:opacity .25s;pointer-events:none}
.diapo.sans-legende .diapo-legende,.diapo.repos button,.diapo.repos .diapo-compte{opacity:0}
.diapo.repos{cursor:none}
@media (hover:none){.diapo-avant,.diapo-apres{display:none!important}}
@media (max-width:640px){.diapo-legende{font-size:.92em}}
@media (prefers-reduced-motion:reduce){.diapo *{transition:none!important}}
`;
  const FLECHE = { avant: "M15 5l-7 7 7 7", apres: "M9 5l7 7-7 7", fermer: "M6 6l12 12M18 6L6 18" };

  function element(balise, classe, texte) {
    const e = document.createElement(balise);
    if (classe) e.className = classe;
    if (texte) e.textContent = texte;
    return e;
  }
  function bouton(classe, nom, action) {
    const b = element("button", "diapo-" + classe);
    b.type = "button"; b.title = nom; b.setAttribute("aria-label", nom);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FLECHE[classe]}"/></svg>`;
    b.addEventListener("click", action);
    return b;
  }
  const propre = (t) => t.replace(/\s*\n\s*/g, " ").trim();

  // Le titre est le dernier intertitre avant l'image ; le son, la ligne « Son : » qui la suit.
  function releve() {
    const vues = []; let titre = "", derniere = null;
    for (const e of document.body.querySelectorAll("h2, h3, img, p")) {
      if (e.matches("h2, h3")) { titre = propre(e.textContent); derniere = null; }
      else if (e.tagName === "IMG") { derniere = { image: e, titre: titre || e.alt, son: "" }; vues.push(derniere); }
      else if (derniere && !derniere.son) {
        for (const s of e.querySelectorAll("strong")) {
          if (!/^Son\s*:/.test(propre(s.textContent))) continue;
          let t = "";
          for (let n = s.nextSibling; n && n.nodeName !== "BR"; n = n.nextSibling) t += n.textContent;
          derniere.son = propre(t);
        }
      }
    }
    return vues;
  }

  function demarre() {
    const vues = releve();
    if (!vues.length) return;
    if (history.state && history.state.diapo) history.replaceState(null, "");   // page rechargée, diaporama ouvert
    document.head.appendChild(element("style", "", CSS));

    const fen = element("div", "diapo"); fen.hidden = true;
    fen.setAttribute("role", "dialog"); fen.setAttribute("aria-modal", "true"); fen.setAttribute("aria-label", "Diaporama");
    const piste = element("div", "diapo-piste"); piste.tabIndex = -1;
    vues.forEach((v) => {
      const vue = element("div", "diapo-vue"); v.grande = element("img");
      v.grande.alt = v.titre; v.grande.draggable = false; v.grande.decoding = "async";
      vue.appendChild(v.grande); piste.appendChild(vue);
    });
    const legende = element("div", "diapo-legende"), titre = element("div", "diapo-titre"), son = element("div", "diapo-son");
    legende.setAttribute("aria-live", "polite"); legende.append(titre, son);
    const compte = element("div", "diapo-compte");
    const avant = bouton("avant", "Image précédente", () => va(i - 1)), apres = bouton("apres", "Image suivante", () => va(i + 1));
    const fermer = bouton("fermer", "Fermer le diaporama", quitte);
    fen.append(piste, legende, compte, avant, apres, fermer);
    document.body.appendChild(fen);

    let i = 0, largeur = 0, minuterie = 0, pleinEcran = false, tire = null, cible = null;
    const calme = matchMedia("(prefers-reduced-motion: reduce)");

    function montre(n) {
      i = n;
      // L'image courante et ses voisines seulement : la page reste légère.
      for (const k of [n, n + 1, n - 1, n + 2]) if (vues[k] && !vues[k].grande.src) vues[k].grande.src = vues[k].image.src;
      titre.textContent = vues[n].titre; son.textContent = vues[n].son;
      compte.textContent = `${n + 1} / ${vues.length}`;
      avant.disabled = n === 0; apres.disabled = n === vues.length - 1;
    }
    function va(n, net) {
      n = Math.max(0, Math.min(vues.length - 1, n));
      montre(n);
      if (Math.abs(piste.scrollLeft - n * piste.clientWidth) > 2) cible = n;
      piste.scrollTo({ left: n * piste.clientWidth, behavior: net || calme.matches ? "instant" : "smooth" });
    }
    function reveille() {
      fen.classList.remove("repos"); clearTimeout(minuterie);
      minuterie = setTimeout(() => { if (!fen.querySelector("button:focus-visible")) fen.classList.add("repos"); }, 2500);
    }
    const enPleinEcran = () => document.fullscreenElement || document.webkitFullscreenElement;
    function reste(inerte) {   // le reste de la page ne défile plus et ne prend plus le clavier
      document.documentElement.style.overflow = inerte ? "hidden" : "";
      for (const e of document.body.children) if (e !== fen) e.inert = inerte;
    }
    function ouvre(n) {
      fen.hidden = false; reste(true);
      // Sur iPhone, pas de vrai plein écran : la fenêtre fixe couvre déjà toute la page.
      const demande = fen.requestFullscreen || fen.webkitRequestFullscreen;
      if (demande) Promise.resolve(demande.call(fen)).then(() => { pleinEcran = !!enPleinEcran(); }, () => {});
      // Sans cela, « retour » ramènerait la page où elle était, et non à la dernière image vue.
      history.scrollRestoration = "manual"; history.pushState({ diapo: true }, "");
      largeur = piste.clientWidth; va(n, true); piste.focus(); reveille();
    }
    function quitte() { if (history.state && history.state.diapo) history.back(); else ferme(); }
    function ferme() {
      if (fen.hidden) return;
      clearTimeout(minuterie);
      if (enPleinEcran()) Promise.resolve((document.exitFullscreen || document.webkitExitFullscreen).call(document)).catch(() => {});
      fen.hidden = true; reste(false);
      pleinEcran = false;
      vues[i].image.scrollIntoView({ block: "center", behavior: "instant" }); vues[i].image.focus({ preventScroll: true });
      setTimeout(() => { history.scrollRestoration = "auto"; }, 300);
    }

    window.addEventListener("popstate", ferme);
    for (const nom of ["fullscreenchange", "webkitfullscreenchange"])
      document.addEventListener(nom, () => { if (enPleinEcran()) pleinEcran = true; else if (pleinEcran && !fen.hidden) { pleinEcran = false; quitte(); } });
    // Au changement de taille, on recale l'image au lieu de croire que le lecteur a glissé.
    new ResizeObserver(() => { if (!fen.hidden && piste.clientWidth !== largeur) { largeur = piste.clientWidth; va(i, true); } }).observe(piste);
    // Pendant un déplacement demandé (cible), on ignore les images traversées ; sinon la légende suit le doigt.
    piste.addEventListener("scroll", () => {
      if (fen.hidden || piste.clientWidth !== largeur) return;
      const n = Math.round(piste.scrollLeft / largeur);
      if (cible !== null) { if (Math.abs(piste.scrollLeft - cible * largeur) < 2) cible = null; }
      else if (n !== i && vues[n]) montre(n);
    });
    for (const g of ["wheel", "touchstart"]) piste.addEventListener(g, () => { cible = null; }, { passive: true });
    fen.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const surBouton = e.target.tagName === "BUTTON";
      const pas = { ArrowRight: i + 1, ArrowDown: i + 1, PageDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, PageUp: i - 1, Home: 0, End: vues.length - 1 }[e.key];
      if (e.key === "Escape") { e.preventDefault(); quitte(); }
      else if (pas !== undefined) { e.preventDefault(); va(pas); reveille(); }
      else if (e.key === " " && !surBouton) { e.preventDefault(); va(i + (e.shiftKey ? -1 : 1)); }
    });
    fen.addEventListener("pointermove", reveille);
    // Le doigt et le pavé tactile glissent tout seuls ; à la souris, on tire l'image.
    piste.addEventListener("pointerdown", (e) => { tire = { x: e.clientX, y: e.clientY }; });
    piste.addEventListener("pointerup", (e) => {
      if (!tire) return;
      const dx = e.clientX - tire.x, dy = e.clientY - tire.y; tire = null;
      if (e.pointerType === "mouse" && Math.abs(dx) > 50) va(i + (dx < 0 ? 1 : -1));
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { fen.classList.toggle("sans-legende"); reveille(); }
    });
    piste.addEventListener("pointercancel", () => { tire = null; });

    vues.forEach((v, n) => {
      v.image.classList.add("diapo-image"); v.image.tabIndex = 0; v.image.setAttribute("role", "button");
      v.image.addEventListener("click", () => ouvre(n));
      v.image.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvre(n); } });
    });
    const lance = element("button", "diapo-ouvrir", "▶ Voir en diaporama"); lance.type = "button";
    lance.addEventListener("click", () => ouvre(0));
    const h1 = document.querySelector("h1");
    const entete = h1 && (h1.closest("header") || h1);
    if (entete) entete.after(lance); else document.body.prepend(lance);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarre); else demarre();
})();
