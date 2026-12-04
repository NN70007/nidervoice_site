// Texte provisoire dans la feuille : pendant la dictée, les mots en cours de reconnaissance s'affichent en bleu pâle
// à l'endroit du curseur, sur un calque posé sur la feuille ; la phrase définitive est ensuite brièvement éclairée.
// Au milieu d'un texte, le calque redessine toute la feuille avec le texte provisoire inséré, et le texte réel est
// masqué le temps de la phrase : les mots qui suivent le curseur se décalent comme si l'on tapait.
// Ne fait PAS : rien n'est écrit dans la feuille par ce module (le texte provisoire n'est jamais copié ni enregistré) ;
// aucun accès réseau.
// Données : le texte provisoire et la position du curseur, en mémoire de la page.

const COPIES = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing", "tabSize",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "textIndent"];

export function creer(feuille, calque) {
  const contenu = document.createElement("div");
  calque.replaceChildren(contenu);
  const cadre = feuille.parentElement;
  let minuterie = 0;
  const reel = (t) => { const s = document.createElement("span"); s.className = "reel"; s.textContent = t; return s; };

  function placer() {
    const s = getComputedStyle(feuille);
    for (const k of COPIES) contenu.style[k] = s[k];
    Object.assign(calque.style, {
      left: feuille.offsetLeft + feuille.clientLeft + "px", top: feuille.offsetTop + feuille.clientTop + "px",
      width: feuille.clientWidth + "px", height: feuille.clientHeight + "px",
    });
    contenu.style.transform = "translateY(" + -feuille.scrollTop + "px)";
  }

  /** Affiche le texte provisoire au curseur (texte vide : efface). */
  function montrer(texte) {
    clearTimeout(minuterie);
    if (!texte) { cadre.classList.remove("provisoire-actif"); contenu.replaceChildren(); return; }
    const v = feuille.value, pos = feuille.selectionEnd;
    const avant = v.slice(0, pos), apres = v.slice(pos);
    const espace = avant && !/\s$/.test(avant) && !/^[,.…)\]]/.test(texte) ? " " : "";
    const fin = apres && /^[\p{L}\p{N}(«]/u.test(apres) ? " " : "";
    const s = document.createElement("span");
    s.className = "provisoire";
    s.textContent = espace + texte + fin;
    const curseur = document.createElement("i");
    if (fin) s.insertBefore(curseur, s.firstChild.splitText(s.textContent.length - 1)); else s.append(curseur);
    contenu.replaceChildren(reel(avant), s, reel(apres + "\n"));
    cadre.classList.add("provisoire-actif");
    placer();
  }

  /** Éclaire brièvement feuille[a, b), le texte qui vient d'être inséré. */
  function eclairer(a, b) {
    cadre.classList.remove("provisoire-actif");
    if (!(b > a)) { contenu.replaceChildren(); return; }
    const v = feuille.value;
    const m = document.createElement("mark");
    m.className = "insere";
    m.textContent = v.slice(a, b);
    contenu.replaceChildren(document.createTextNode(v.slice(0, a)), m, document.createTextNode(v.slice(b) + "\n"));
    placer();
    requestAnimationFrame(() => requestAnimationFrame(() => m.classList.add("pali")));
    clearTimeout(minuterie);
    minuterie = setTimeout(() => contenu.replaceChildren(), 1600);
  }

  /** Position à l'écran de feuille[a, b) (premier rectangle), mesurée sur un calque invisible ; null si hors de vue. */
  function position(a, b) {
    const v = feuille.value, m = document.createElement("span");
    m.textContent = v.slice(a, b);
    const ancien = [...contenu.childNodes];
    contenu.style.visibility = "hidden";
    contenu.replaceChildren(document.createTextNode(v.slice(0, a)), m, document.createTextNode(v.slice(b) + "\n"));
    placer();
    const r = m.getClientRects()[0] || null;
    contenu.replaceChildren(...ancien);
    contenu.style.visibility = "";
    const f = feuille.getBoundingClientRect();
    return r && r.top >= f.top && r.bottom <= f.bottom ? r : null;
  }

  feuille.addEventListener("scroll", placer);
  new ResizeObserver(placer).observe(feuille);
  return { montrer, eclairer, position, effacer: () => montrer("") };
}
