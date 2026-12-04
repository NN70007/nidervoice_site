// Accords simples du pluriel, purement grammaticaux, sur le texte qui vient d'être dicté.
// 1. Corrige seulement ce qui est certain : le mot collé juste après un mot de quantité (« multiples plage » →
//    « multiples plages », « deux nodule » → « deux nodules »), et les adjectifs reconnaissables qui le suivent
//    immédiatement (« plusieurs lésion hépatique » → « plusieurs lésions hépatiques »).
// 2. Au-delà (après « de », « d' »…), ne corrige rien : renvoie les adjectifs restés au singulier pour qu'ils soient
//    soulignés « accord à vérifier ». L'utilisateur décide.
// Ne fait PAS : aucune règle d'après le sens médical ; ne touche jamais au texte déjà écrit avant la dictée,
// aux sigles, nombres, unités ni aux mots déjà au pluriel ; aucun accès réseau.
// Données : le texte dicté et les ~80 caractères qui le précèdent (contexte), en mémoire seulement.

const QUANTITE = new Set(("multiples plusieurs quelques nombreux nombreuses différents différentes divers diverses "
  + "certains certaines des les ces aux leurs deux trois quatre cinq six sept huit neuf dix onze douze quinze vingt").split(" "));
// « les » peut être un pronom (« on les retrouve ») : ignoré après ces mots.
const PRONOM = new Set("je tu il elle on nous vous ils elles qui que ne n".split(" "));
const ARRET = new Set(("de d du des à au aux en et ou avec sans sur sous dans par pour vers chez entre selon dont "
  + "est sont a ont le la l un une ce cet cette son sa").split(" "));
// Articles et déterminants qui peuvent précéder le complément de « de ».
const DETERMINANT = new Set("le la l les un une ce cet cette ces son sa ses leur leurs mon ma mes notre votre".split(" "));
// Mots en -al qui sont des noms courants en imagerie (pas des adjectifs à accorder).
const NOMS_AL = new Set("signal hypersignal hyposignal isosignal canal total".split(" "));
const UNITES = new Set(("mm cm m ml l dl mg g kg ms s h min ua uh gy msv mgy cc kv kev mhz t "
  + "janvier février mars avril mai juin juillet août septembre octobre novembre décembre").split(" "));
// Terminaisons d'adjectifs reconnaissables (corrigés automatiquement juste après le nom).
const ADJ_SUR = /(ique|aire|oïde|oide|if|ive|eux|euse|ée|é|ible|able|ant|ante|ent|ente|ien|ienne|elle|el|ile|ale)$/;
// Terminaisons d'adjectifs à signaler seulement (genre ou rôle incertain : -al → -aux ou -ales ; -eur).
const ADJ_DOUTE = /(al|eur|eure|aire|ique|if|ive|eux|euse|ée|é|ible|able|ant|ante|ent|ente|ien|ienne|elle|el|ile|ale|oïde|oide)$/;

const MOT = /[\p{L}\p{N}][\p{L}\p{N}-]*/gu; // l'apostrophe sépare : « d'hypersignal » = « d » + « hypersignal »
const pluriel = (m) => /[sxz]$/i.test(m);
const sigle = (m) => /\d/.test(m) || (m.length > 1 && m === m.toUpperCase());
const bas = (m) => m.toLowerCase().replace(/[’']$/, "");

/** Forme plurielle d'un mot, ou null si on ne sait pas la donner sans risque. */
function plurielDe(m) {
  const b = m.toLowerCase();
  if (NOMS_AL.has(b)) return m.slice(0, -2) + (m.endsWith("AL") ? "AUX" : "aux"); // signal → signaux
  if (/al$/.test(b)) return null; // adjectif en -al : -aux ou -ales selon le genre, ne pas deviner
  if (/(eau|au)$/.test(b)) return m + "x";
  if (/eu$/.test(b) && !/(pneu|bleu)$/.test(b)) return m + "x";
  if (/(ail)$/.test(b)) return null;
  return m + "s";
}

/** Le mot qui suit un mot de quantité doit-il être traité ? */
function candidat(m) {
  const b = bas(m);
  return m.length > 2 && !pluriel(m) && !sigle(m) && !UNITES.has(b) && !ARRET.has(b) && !QUANTITE.has(b) && /\p{L}/u.test(m);
}

/**
 * Accorde le texte dicté `texte`, écrit juste après `avant`.
 * Renvoie { texte, verifier } : texte corrigé, et mots du texte dicté à souligner « accord à vérifier ».
 */
export function accorder(avant, texte) {
  if (!texte) return { texte, verifier: [] };
  const contexte = avant.slice(-80);
  const tout = contexte + texte;
  const debutDicte = contexte.length;
  const jetons = [...tout.matchAll(MOT)].map((m) => ({ m: m[0], i: m.index }));
  const modifs = []; // [position, ancien, nouveau]
  const verifier = new Set();
  const separes = (a, b) => /[.,;:!?()\n«»]/.test(tout.slice(a.i + a.m.length, b.i)); // ponctuation entre deux mots

  for (let q = 0; q < jetons.length - 1; q++) {
    const quant = bas(jetons[q].m);
    if (!QUANTITE.has(quant) && !(/^\d+$/.test(quant) && Number(quant) >= 2)) continue;
    if (quant === "les" && q > 0 && PRONOM.has(bas(jetons[q - 1].m))) continue;
    if (/^\d+$/.test(quant) && /\d[,.]$/.test(tout.slice(0, jetons[q].i))) continue; // 1,5 cm : décimale
    let k = q + 1;
    if (separes(jetons[q], jetons[k])) continue;
    // 1. le nom collé au mot de quantité
    const nom = jetons[k];
    if (candidat(nom.m)) {
      if (nom.i >= debutDicte) {
        // « pour les comparer » : « les » pronom devant un infinitif possible → signalé, jamais corrigé
        const p = quant === "les" && /(er|ir)$/i.test(nom.m) ? null : plurielDe(nom.m);
        if (p) modifs.push([nom.i, nom.m, p]); else verifier.add(nom.m);
      }
    } else if (!pluriel(nom.m)) continue; // sigle, unité, nombre… : rien à faire
    // adjectifs reconnaissables collés au nom
    k++;
    while (k < jetons.length && !separes(jetons[k - 1], jetons[k])) {
      const a = jetons[k], b = bas(a.m);
      if (ARRET.has(b) || sigle(a.m)) break;
      if (pluriel(a.m)) { k++; continue; }
      if (!ADJ_DOUTE.test(b) || NOMS_AL.has(b) || a.m.length <= 3) break;
      if (a.i >= debutDicte) {
        const p = ADJ_SUR.test(b) && !/al$/.test(b) ? plurielDe(a.m) : null; // -al, -eur : signalé seulement
        if (p) modifs.push([a.i, a.m, p]); else verifier.add(a.m);
      }
      k++;
    }
    // 2. après un « de » / « d' » : signaler les adjectifs au singulier jusqu'à la ponctuation
    if (k < jetons.length && /^(de|d|du|des)$/.test(bas(jetons[k].m)) && !separes(jetons[k - 1], jetons[k])) {
      // le complément de « de » n'est jamais signalé ; on saute d'abord son article (« de la normale », « de l'organe »)
      let c = k + 1;
      while (c < jetons.length && DETERMINANT.has(bas(jetons[c].m)) && !separes(jetons[c - 1], jetons[c])) c++;
      let n = c + 1;
      for (let pas = 0; n < jetons.length && pas < 6 && !separes(jetons[n - 1], jetons[n]); n++, pas++) {
        const a = jetons[n], b = bas(a.m);
        if (ARRET.has(b) || QUANTITE.has(b)) break;
        if (a.i >= debutDicte && !pluriel(a.m) && !sigle(a.m) && !NOMS_AL.has(b) && a.m.length > 3 && ADJ_DOUTE.test(b)) verifier.add(a.m);
      }
    }
  }

  let resultat = tout;
  for (const [i, ancien, nouveau] of modifs.sort((x, y) => y[0] - x[0])) {
    if (resultat.slice(i, i + ancien.length) === ancien) resultat = resultat.slice(0, i) + nouveau + resultat.slice(i + ancien.length);
  }
  return { texte: resultat.slice(debutDicte), verifier: [...verifier] };
}
