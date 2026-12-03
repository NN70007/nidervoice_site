// Tests des blocs de texte de la dictée (nom des blocs, commande « ajouter … », chiffrement). Lancer : node dev/dictee-blocs.test.mjs
import assert from "node:assert/strict";
import { simple, refusTitre, commande, ouvrir } from "../dictee/app/blocs.js";

const L = [
  { id: "1", cat: "cr", titre: "Thorax normal", texte: "Pas d'anomalie." },
  { id: "2", cat: "tech", titre: "Technique scanner abdo", texte: "Acquisition hélicoïdale." },
  { id: "3", cat: "cr", titre: "Écho abdo normale", texte: "Foie normal." },
];
assert.equal(simple("Écho  abdo, normale."), "echo abdo normale");
// noms
assert.equal(refusTitre("thorax normal", L), "Un bloc porte déjà ce nom.");
assert.match(refusTitre("Thorax normal de face", L), /Trop proche/);
assert.match(refusTitre("Thorax", L), /Trop proche/);
assert.equal(refusTitre("Thorax normal", L, "1"), null); // le bloc lui-même
assert.equal(refusTitre("Genou normal", L), null);
assert.match(refusTitre("ajouter genou", L), /ajouter/);
assert.match(refusTitre("", L), /nom/);
// commande vocale
let c = commande("Ajouter thorax normal.", L);
assert.equal(c.bloc.id, "1"); assert.equal(c.avant, ""); assert.equal(c.apres, "");
c = commande("Indication toux, ajouter thorax normal, conclusion normale", L);
assert.equal(c.avant, "Indication toux,"); assert.equal(c.bloc.id, "1"); assert.equal(c.apres, "conclusion normale");
c = commande("ajouter écho abdo normale", L);
assert.equal(c.bloc.id, "3");
c = commande("Ajouter Technique scanner abdo", L);
assert.equal(c.bloc.id, "2");
assert.equal(commande("ajouter thorax", L), null); // nom incomplet : écrit normalement
assert.equal(commande("il faut ajouter du produit de contraste", L), null);
assert.equal(commande("thorax normal", L), null); // sans « ajouter »
// chiffrement : aller-retour, et une liste illisible n'est jamais réécrite
const cle = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
const memoire = {};
globalThis.localStorage = { getItem: (k) => memoire[k] ?? null, setItem: (k, v) => { memoire[k] = v; } };
const etats = [];
let b = await ouvrir({ cle, intranet: true, etat: (t) => etats.push(t) });
assert.equal(b.ajouter({ cat: "cr", titre: "Thorax normal", texte: "Pas d'anomalie.\n" }), null);
assert.match(b.ajouter({ cat: "cr", titre: "thorax normal de face", texte: "x" }), /Trop proche/);
await new Promise((r) => setTimeout(r, 50));
assert.ok(!memoire["nv-blocs"].includes("anomalie"), "texte en clair dans le stockage");
b = await ouvrir({ cle, intranet: true, etat: () => {} });
assert.deepEqual(b.liste().map((x) => [x.titre, x.texte]), [["Thorax normal", "Pas d'anomalie."]]);
const autre = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
const avant = memoire["nv-blocs"];
b = await ouvrir({ cle: autre, intranet: true, etat: () => {} });
assert.ok(b.bloque());
assert.match(b.ajouter({ cat: "cr", titre: "Genou", texte: "x" }), /modification impossible/);
await new Promise((r) => setTimeout(r, 50));
assert.equal(memoire["nv-blocs"], avant);
console.log("blocs : tous les tests passent");
