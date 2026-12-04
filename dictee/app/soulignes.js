// Mots douteux soulignés : un calque transparent posé sur la feuille souligne les mots sur lesquels le modèle a hésité,
// pour que la relecture aille droit aux endroits à risque. Un mot modifié à la main cesse d'être souligné.
// Ne fait PAS : aucune correction, aucun jugement sur le contenu médical ; aucun accès réseau ; rien n'est enregistré.
// Données : les positions des mots douteux dans la feuille (mémoire de la page).

const lettre = /[\p{L}\p{N}]/u;
const COPIES = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "wordSpacing", "tabSize",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "textIndent"];

export function creer(feuille, calque) {
  let zones = []; // [debut, fin) dans la feuille
  let valeur = feuille.value;
  const contenu = document.createElement("div");
  calque.replaceChildren(contenu);

  function placer() {
    const s = getComputedStyle(feuille);
    for (const k of COPIES) contenu.style[k] = s[k];
    Object.assign(calque.style, {
      left: feuille.offsetLeft + feuille.clientLeft + "px", top: feuille.offsetTop + feuille.clientTop + "px",
      width: feuille.clientWidth + "px", height: feuille.clientHeight + "px",
    });
    contenu.style.transform = "translateY(" + -feuille.scrollTop + "px)";
  }

  function dessiner() {
    if (!zones.length) { contenu.replaceChildren(); return; }
    const morceaux = [];
    let p = 0;
    for (const [a, b] of zones) {
      if (a > p) morceaux.push(document.createTextNode(valeur.slice(p, a)));
      const m = document.createElement("mark");
      m.textContent = valeur.slice(a, b);
      morceaux.push(m);
      p = b;
    }
    morceaux.push(document.createTextNode(valeur.slice(p) + "\n"));
    contenu.replaceChildren(...morceaux);
    placer();
  }

  /** La feuille a changé : décale les zones, oublie celles qui ont été touchées. */
  function suivre(nouvelle) {
    if (nouvelle === valeur) return;
    let p = 0;
    const lim = Math.min(nouvelle.length, valeur.length);
    while (p < lim && nouvelle[p] === valeur[p]) p++;
    let s = 0;
    while (s < lim - p && nouvelle[nouvelle.length - 1 - s] === valeur[valeur.length - 1 - s]) s++;
    const finAncien = valeur.length - s, delta = nouvelle.length - valeur.length;
    zones = zones.filter(([a, b]) => b <= p || a >= finAncien).map(([a, b]) => (a >= finAncien ? [a + delta, b + delta] : [a, b]));
    valeur = nouvelle;
    dessiner();
  }

  /** Souligne, dans feuille[de, a), chaque mot de la liste (mot entier, sans tenir compte des majuscules). */
  function ajouter(mots, de, a) {
    suivre(feuille.value);
    if (!mots || !mots.length) return;
    const bas = valeur.toLowerCase();
    for (const m of new Set(mots.map((x) => x.toLowerCase()))) {
      let i = bas.indexOf(m, de);
      while (i >= 0 && i + m.length <= a) {
        const libre = (j) => j < 0 || j >= valeur.length || !lettre.test(valeur[j]);
        if (libre(i - 1) && libre(i + m.length) && !zones.some(([x, y]) => i < y && i + m.length > x)) zones.push([i, i + m.length]);
        i = bas.indexOf(m, i + m.length);
      }
    }
    zones.sort((x, y) => x[0] - y[0]);
    dessiner();
  }

  feuille.addEventListener("scroll", placer);
  new ResizeObserver(placer).observe(feuille);
  return { suivre, ajouter, nombre: () => zones.length };
}
