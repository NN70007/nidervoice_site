// Tests de la mise en forme en texte brut : node dev/dictee-mise-en-forme.test.mjs
import assert from "node:assert/strict";
import * as M from "../dictee/app/mise-en-forme.js";

const app = (v, r) => (r ? v.slice(0, r.de) + r.texte + v.slice(r.a) : v);
const t = (f, v, de, a, attendu) => assert.equal(app(v, f(v, de, a)), attendu, f.name + " " + JSON.stringify(v));

// Titre, puis retrait du trait au second appel
t(M.titre, "Avant\nConclusion\nTexte", 8, 8, "Avant\nCONCLUSION\n——————————\nTexte");
t(M.titre, "CONCLUSION\n——————————\nTexte", 3, 3, "CONCLUSION\nTexte");
t(M.titre, "Fin", 1, 1, "FIN\n———");
assert.equal(M.titre("a\n\nb", 2), null);
// Majuscules
t(M.majuscules, "pas de lésion", 0, 3, "PAS de lésion");
t(M.majuscules, "a\npas de lésion", 3, 3, "a\nPAS DE LÉSION");
// Puces sur plusieurs lignes, lignes vides et traits épargnés, bascule
t(M.puces, "Un\nDeux\n\nTrois", 0, 13, "• Un\n• Deux\n\n• Trois");
t(M.puces, "• Un\n• Deux", 0, 10, "Un\nDeux");
t(M.puces, "    Sous", 2, 2, "    – Sous");
t(M.puces, "1) Un", 0, 0, "• Un");
// Numéros recalculés
t(M.numeros, "Un\nDeux\nTrois", 0, 13, "1) Un\n2) Deux\n3) Trois");
t(M.numeros, "• Un\n• Deux", 0, 10, "1) Un\n2) Deux");
t(M.numeros, "1) Un\n2) Deux", 0, 12, "Un\nDeux");
// Retraits
t(M.retrait, "• Un\nDeux", 0, 9, "    – Un\n    Deux");
t(M.sansRetrait, "    – Un\n    Deux\nTrois", 0, 22, "• Un\nDeux\nTrois");
t(M.sansRetrait, "        – Un", 0, 0, "    – Un");
// Sélection se terminant juste après un retour à la ligne : la ligne suivante n'est pas touchée
t(M.puces, "Un\nDeux", 0, 3, "• Un\nDeux");
console.log("mise en forme : tous les tests passent");
