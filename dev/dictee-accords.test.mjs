// Tests des accords simples : node dev/dictee-accords.test.mjs
import assert from "node:assert/strict";
import { accorder } from "../dictee/app/accords.js";

const t = (avant, texte, attendu, verifier = []) => {
  const r = accorder(avant, texte);
  assert.equal(r.texte, attendu, JSON.stringify([avant, texte]));
  assert.deepEqual(r.verifier.sort(), verifier.sort(), "à vérifier : " + texte);
};
// 1. corrections certaines
t("", "Multiples plage d'hypersignal", "Multiples plages d'hypersignal");
t("", "Deux nodule", "Deux nodules");
t("", "plusieurs lésion hépatique", "plusieurs lésions hépatiques");
t("", "quelques bulle", "quelques bulles");
t("", "3 nodule pulmonaire", "3 nodules pulmonaires");
t("", "des ganglion axillaire", "des ganglions axillaires");
t("", "des tissu nodulaire", "des tissus nodulaires");
t("", "des réseau", "des réseaux");
t("Il existe ", "plusieurs", "plusieurs");                 // quantité seule
t("Il existe plusieurs ", "lésion", "Il existe plusieurs ".slice(20) + "lésions"); // quantité dans le contexte, nom dicté
// 2. après « de » : signaler, ne pas corriger
t("", "Multiples plages d'hypersignal T2 FLAIR périventriculaire", "Multiples plages d'hypersignal T2 FLAIR périventriculaire", ["périventriculaire"]);
t("", "plusieurs foyers de condensation alvéolaire", "plusieurs foyers de condensation alvéolaire", ["alvéolaire"]);
t("", "deux nodule rénal", "deux nodules rénal", ["rénal"]);       // -al : genre inconnu
t("", "deux lobe supérieur", "deux lobes supérieur", ["supérieur"]); // -eur : signalé seulement
// rien à faire
t("", "Pas de nodule.", "Pas de nodule.");
t("on les ", "retrouve", "retrouve");                               // pronom
t("", "les deux poumons", "les deux poumons");
t("", "2 mm", "2 mm");
t("", "1,5 cm", "1,5 cm");
t("", "de 2 à 3 mm", "de 2 à 3 mm");
t("", "le 12 janvier", "le 12 janvier");
t("", "en T2 FLAIR", "en T2 FLAIR");
t("", "des hypersignal", "des hypersignaux");                      // nom en -al connu : -aux
t("", "plusieurs hypersignal FLAIR", "plusieurs hypersignaux FLAIR");
t("", "deux nodule. Lésion hépatique", "deux nodules. Lésion hépatique");
t("Plusieurs lésions ", "hépatique", "hépatiques");                 // dictée coupée par une pause : le contexte compte
t("", "un nodule", "un nodule");
t("", "pour les comparer", "pour les comparer", ["comparer"]);
t("", "les artère rénale", "les artères rénales");
console.log("accords : tous les tests passent");
