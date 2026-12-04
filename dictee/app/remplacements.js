// Corrections appliquées tout de suite : « toujours remplacer X par Y », choisi par l'utilisateur après avoir corrigé
// un mot dicté. Le remplacement se fait sur chaque morceau dicté, avant son écriture dans la feuille.
// Ne fait PAS : aucune correction décidée par le logiciel ; aucun accès réseau (la liste est rangée, chiffrée, avec
// les blocs) ; ne touche pas au texte déjà écrit.
// Données : la liste des paires choisies par l'utilisateur (au plus 2000).

export const MAX = 2000;
const MOTS_MAX = 3;
const LONGUEUR_MAX = 40;
const lettres = "[\\p{L}\\p{N}]";
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mots = (t) => t.trim().split(/\s+/).filter(Boolean);

/**
 * Paire acceptable ? Renvoie null si oui, sinon la raison. courant(mot) dit si un mot est un mot courant du français :
 * remplacer partout un mot courant isolé (« de », « pas »…) abîmerait toutes les dictées.
 */
export function refus(ecrit, voulu, liste, courant = () => false) {
  ecrit = ecrit.trim(); voulu = voulu.trim();
  if (!ecrit || !voulu) return "Indiquez le mot écrit et le mot voulu.";
  if (mots(ecrit).length > MOTS_MAX || mots(voulu).length > MOTS_MAX) return MOTS_MAX + " mots au plus de chaque côté.";
  if (ecrit.length > LONGUEUR_MAX || voulu.length > LONGUEUR_MAX) return LONGUEUR_MAX + " caractères au plus.";
  if (/\d/.test(ecrit + voulu)) return "Pas de chiffres : un nombre dicté ne doit jamais être remplacé.";
  if (ecrit.toLowerCase() === voulu.toLowerCase()) return "Les deux mots sont identiques.";
  if (mots(ecrit).length === 1 && courant(ecrit)) return "« " + ecrit + " » est un mot courant : il serait remplacé partout.";
  if (liste.some((p) => p.ecrit.toLowerCase() === ecrit.toLowerCase())) return "Ce mot a déjà un remplacement.";
  if (liste.length >= MAX) return MAX + " remplacements au plus.";
  return null;
}

/** Applique la liste à un texte dicté, en un seul passage (un remplacement n'est jamais remplacé à son tour).
 *  Majuscule initiale gardée (« Focis » → « Foci… »). */
export function appliquer(texte, liste) {
  if (!texte || !liste.length) return texte;
  const cle = (s) => mots(s).join(" ").toLowerCase();
  const table = new Map(liste.map((p) => [cle(p.ecrit), p.voulu]));
  const tries = [...liste].sort((a, b) => b.ecrit.length - a.ecrit.length);
  const motif = new RegExp("(?<!" + lettres + ")(?:" + tries.map((p) => mots(p.ecrit).map(echapper).join("\\s+")).join("|")
    + ")(?!" + lettres + ")", "giu");
  return texte.replace(motif, (trouve) => {
    const voulu = table.get(cle(trouve));
    if (voulu === undefined) return trouve;
    return /^\p{Lu}/u.test(trouve) && /^\p{Ll}/u.test(voulu) ? voulu[0].toUpperCase() + voulu.slice(1) : voulu;
  });
}
