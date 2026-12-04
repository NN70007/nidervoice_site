// Tests des corrections appliquées tout de suite. Lancer : node dev/dictee-remplacements.test.mjs
import assert from "node:assert/strict";
import { refus, appliquer } from "../dictee/app/remplacements.js";
const L = [{ ecrit: "focis", voulu: "foci" }, { ecrit: "Dupuytrain", voulu: "Dupuytren" }, { ecrit: "lignes d'agrafe", voulu: "ligne d'agrafes" }, { ecrit: "foci", voulu: "XXX" }];
assert.equal(appliquer("Plusieurs focis hépatiques", L), "Plusieurs foci hépatiques"); // pas de cascade foci -> XXX
assert.equal(appliquer("Focis multiples", L), "Foci multiples");
assert.equal(appliquer("maladie de dupuytrain droite", L), "maladie de Dupuytren droite");
assert.equal(appliquer("Lignes  d'agrafe abdominale", L), "Ligne d'agrafes abdominale");
assert.equal(appliquer("efocisme", L), "efocisme"); // pas dans un autre mot
assert.equal(appliquer("rien à faire", []), "rien à faire");
const courant = (m) => ["de", "pas", "le"].includes(m.toLowerCase());
assert.match(refus("de", "des", L, courant), /courant/);
assert.match(refus("focis", "foyers", L), /déjà/);
assert.match(refus("T2", "T3", L), /chiffres/);
assert.match(refus("a b c d", "x", L), /3 mots/);
assert.equal(refus("enthéso-pathie", "enthésopathie", L), null);
assert.equal(refus("pas de", "pas d'", L, courant), null); // deux mots : autorisé
console.log("remplacements : tous les tests passent");
