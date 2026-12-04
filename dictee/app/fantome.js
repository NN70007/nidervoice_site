// Texte provisoire dans la feuille : pendant la dictée, les mots en cours de reconnaissance s'affichent en bleu pâle
// à l'endroit du curseur, sur un calque posé sur la feuille ; la phrase définitive est ensuite brièvement éclairée.
// Ne fait PAS : rien n'est écrit dans la feuille par ce module (le texte provisoire n'est jamais copié ni enregistré) ;
// aucun accès réseau.
// Données : le texte provisoire et la position du curseur, en mémoire de la page.

const COPIES = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing", "tabSize",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "textIndent"];

export function creer(feuille, calque) {
  const contenu = document.createElement("div");
  calque.replaceChildren(contenu);
  let minuterie = 0;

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
    if (!texte) { contenu.replaceChildren(); return; }
    const v = feuille.value, pos = feuille.selectionEnd;
    const avant = v.slice(0, pos);
    const espace = avant && !/\s$/.test(avant) && !/^[,.…)\]]/.test(texte) ? " " : "";
    const s = document.createElement("span");
    s.className = "provisoire";
    s.textContent = espace + texte;
    const curseur = document.createElement("i");
    s.append(curseur);
    contenu.replaceChildren(document.createTextNode(avant), s, document.createTextNode("\n"));
    placer();
  }

  /** Éclaire brièvement feuille[a, b), le texte qui vient d'être inséré. */
  function eclairer(a, b) {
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

  feuille.addEventListener("scroll", placer);
  new ResizeObserver(placer).observe(feuille);
  return { montrer, eclairer, effacer: () => montrer("") };
}
