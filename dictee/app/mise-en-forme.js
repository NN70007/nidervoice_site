/**
 * Mise en forme en texte brut : titres soulignés, puces, numéros, retraits, majuscules.
 * Ne fait PAS : aucun accès réseau, aucune mise en forme riche (gras, HTML) ; ne touche qu'au texte passé.
 * Caractères retenus après essai de collage dans le logiciel de destination :
 * « — » sous les titres, « • » puce, « – » sous-puce, « 1) » numéro, 4 espaces pour un retrait (pas de tabulation).
 */

export const TRAIT = "—";
const PUCE = "• ";
const SOUS = "– ";
const RET = "    ";

const estTrait = (l) => /^—+$/.test(l.trim());
const vide = (l) => !l.trim();

/** Découpe une ligne : retrait, marque (puce, sous-puce ou numéro), texte. */
function decouper(l) {
  const m = l.match(/^( *)(• |– |\d+\) )?(.*)$/s);
  return { r: m[1], p: m[2] || "", t: m[3] };
}

/** Bornes des lignes touchées par la sélection [de, a). */
function bornes(v, de, a) {
  const debut = v.lastIndexOf("\n", de - 1) + 1;
  const finSel = a > de && v[a - 1] === "\n" ? a - 1 : a;
  let fin = v.indexOf("\n", Math.max(finSel, de));
  if (fin < 0) fin = v.length;
  return { debut, fin };
}

/** Applique f aux lignes sélectionnées ; renvoie le remplacement à faire et la sélection finale. */
function surLignes(v, de, a, f) {
  const { debut, fin } = bornes(v, de, a);
  const texte = f(v.slice(debut, fin).split("\n")).join("\n");
  return { de: debut, a: fin, texte, selDe: debut, selA: debut + texte.length };
}

const utiles = (L) => L.filter((l) => !vide(l) && !estTrait(l));

/** Titre : ligne en majuscules + trait de même longueur dessous ; un second appel retire le trait. */
export function titre(v, de) {
  const { debut, fin } = bornes(v, de, de);
  let finSuiv = v.indexOf("\n", fin + 1);
  if (finSuiv < 0) finSuiv = v.length;
  if (fin < v.length && estTrait(v.slice(fin + 1, finSuiv))) {
    return { de: fin, a: finSuiv, texte: "", selDe: debut, selA: debut };
  }
  const t = v.slice(debut, fin).trim().toUpperCase();
  if (!t) return null;
  return { de: debut, a: fin, texte: t + "\n" + TRAIT.repeat(t.length), selDe: debut + t.length, selA: debut + t.length };
}

/** Majuscules : la sélection, ou les lignes du curseur s'il n'y a pas de sélection. */
export function majuscules(v, de, a) {
  if (de === a) return surLignes(v, de, a, (L) => L.map((l) => l.toUpperCase()));
  const texte = v.slice(de, a).toUpperCase();
  return { de, a, texte, selDe: de, selA: a };
}

/** Puces : « • » (« – » sur une ligne en retrait) ; retirées si toutes les lignes en ont déjà. */
export function puces(v, de, a) {
  return surLignes(v, de, a, (L) => {
    const toutes = utiles(L).every((l) => /^ *(• |– )/.test(l));
    return L.map((l) => {
      if (vide(l) || estTrait(l)) return l;
      const x = decouper(l);
      return toutes ? x.r + x.t : x.r + (x.r ? SOUS : PUCE) + x.t;
    });
  });
}

/** Numéros « 1) », recalculés sur la sélection ; retirés si toutes les lignes en ont déjà. */
export function numeros(v, de, a) {
  return surLignes(v, de, a, (L) => {
    const toutes = utiles(L).every((l) => /^ *\d+\) /.test(l));
    let n = 0;
    return L.map((l) => {
      if (vide(l) || estTrait(l)) return l;
      const x = decouper(l);
      return toutes ? x.r + x.t : x.r + ++n + ") " + x.t;
    });
  });
}

/** Retrait de 4 espaces ; une puce « • » devient sous-puce « – ». */
export function retrait(v, de, a) {
  return surLignes(v, de, a, (L) =>
    L.map((l) => {
      if (vide(l)) return l;
      const x = decouper(l);
      return RET + x.r + (x.p === PUCE ? SOUS : x.p) + x.t;
    }),
  );
}

/** Retire un retrait de 4 espaces ; une sous-puce revenue au bord redevient « • ». */
export function sansRetrait(v, de, a) {
  return surLignes(v, de, a, (L) =>
    L.map((l) => {
      if (!l.startsWith(RET)) return l;
      const x = decouper(l.slice(RET.length));
      return x.r + (x.p === SOUS && !x.r ? PUCE : x.p) + x.t;
    }),
  );
}
