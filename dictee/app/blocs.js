// Blocs de texte préparés (« Thorax normal », technique d'un scanner…) : liste, recherche, commande vocale
// « ajouter <nom du bloc> », chiffrement. Un bloc est du texte écrit par l'utilisateur, inséré tel quel.
// Ne fait PAS : aucune rédaction, aucune modification ni interprétation du contenu ; aucun envoi en clair.
// Accès réseau : seulement blocs.php de ce site (liste chiffrée dans le navigateur, que le serveur ne peut pas lire) ;
// en version intranet, aucun : la liste chiffrée reste dans ce navigateur.
// Données : titres et textes des blocs, et réglages personnels rangés avec eux (corrections automatiques, boutons du
// SpeechMike) ; mémoire de la page, chiffrés AES-GCM avant tout enregistrement.

export const TYPES = { tech: "Technique", cr: "Compte rendu" };
const MAX_BLOCS = 200;
const MAX_TITRE = 60;
const MAX_TEXTE = 4000;
const MOTS_TITRE = 6;
const LIEN = new TextEncoder().encode("nidervoice-blocs");
const octets = new TextEncoder();
const texte = new TextDecoder();
const enB64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

/** Forme simplifiée d'un mot ou d'un titre : minuscules, sans accents ni ponctuation. */
export function simple(t) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const mots = (t) => simple(t).split(" ").filter(Boolean);
const AJOUTER = new Set(["ajouter", "ajoute", "ajoutez", "ajoutes"]);

/**
 * Titre acceptable ? Renvoie null s'il l'est, sinon la raison du refus. Deux titres dont l'un commence comme
 * l'autre sont refusés : à la voix, « ajouter thorax normal » et « ajouter thorax normal de face » se confondraient.
 */
export function refusTitre(titre, liste, idExclu) {
  const m = mots(titre);
  if (!m.length) return "Donnez un nom au bloc.";
  if (m.length > MOTS_TITRE || titre.length > MAX_TITRE) return "Nom trop long : " + MOTS_TITRE + " mots au plus.";
  if (AJOUTER.has(m[0])) return "Le nom ne doit pas commencer par « ajouter ».";
  for (const b of liste) {
    if (b.id === idExclu) continue;
    const n = mots(b.titre);
    const court = Math.min(n.length, m.length);
    if (n.slice(0, court).join(" ") === m.slice(0, court).join(" ")) {
      return n.length === m.length ? "Un bloc porte déjà ce nom." : "Trop proche de « " + b.titre + " » : à la voix, les deux se confondraient.";
    }
  }
  return null;
}

/**
 * Cherche « ajouter <nom d'un bloc> » dans un morceau dicté. Renvoie { avant, bloc, apres } (textes bruts du
 * morceau, avant et après la commande) ou null. Le nom doit être dit en entier, dans l'ordre.
 */
export function commande(brut, liste) {
  if (!brut || !liste.length) return null;
  const jetons = brut.split(/(\s+)/); // mots aux indices pairs, espaces aux indices impairs
  const formes = jetons.map((j, i) => (i % 2 ? "" : simple(j)));
  const tries = liste.map((b) => ({ b, n: mots(b.titre) })).filter((x) => x.n.length).sort((x, y) => y.n.length - x.n.length);
  for (let i = 0; i < jetons.length; i += 2) {
    if (!AJOUTER.has(formes[i])) continue;
    for (const { b, n } of tries) {
      let k = i + 2, ok = true;
      const suite = [];
      while (suite.length < n.length && k < jetons.length) {
        for (const p of formes[k].split(" ").filter(Boolean)) suite.push(p);
        k += 2;
      }
      if (suite.length !== n.length) ok = false;
      else for (let w = 0; w < n.length; w++) if (suite[w] !== n[w]) { ok = false; break; }
      if (ok) return { avant: jetons.slice(0, i).join("").trim(), bloc: b, apres: jetons.slice(k).join("").replace(/^[\s,.;:]+/, "").trim() };
    }
  }
  return null;
}

/* ---------- Chiffrement et enregistrement ---------- */

async function chiffrer(cle, donnees) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: LIEN }, cle, octets.encode(JSON.stringify(donnees))));
  return { v: 1, iv: enB64(iv), c: enB64(c) };
}

async function dechiffrer(cle, paquet) {
  const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(paquet.iv), additionalData: LIEN }, cle, deB64(paquet.c));
  return JSON.parse(texte.decode(clair));
}

/** Stockage : blocs.php (en ligne, chiffré) ou ce navigateur (intranet, chiffré aussi). */
function stockage(intranet, csrf) {
  if (intranet) {
    return {
      lire: async () => { try { const v = localStorage.getItem("nv-blocs"); return v ? JSON.parse(v) : null; } catch { return null; } },
      ecrire: async (p) => { localStorage.setItem("nv-blocs", JSON.stringify(p)); },
      effacer: async () => { localStorage.removeItem("nv-blocs"); },
    };
  }
  return {
    lire: async () => {
      const r = await fetch("blocs.php", { credentials: "same-origin", cache: "no-store", headers: { "X-CSRF": csrf } });
      if (!r.ok) throw new Error("lecture impossible (" + r.status + ")");
      return (await r.json()).d;
    },
    ecrire: async (p) => {
      const r = await fetch("blocs.php", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF": csrf }, body: JSON.stringify(p),
      });
      if (!r.ok) throw new Error("enregistrement impossible (" + r.status + ")");
    },
    effacer: async () => {
      const r = await fetch("blocs.php?effacer=1", { method: "POST", credentials: "same-origin", headers: { "X-CSRF": csrf } });
      if (!r.ok) throw new Error("effacement impossible (" + r.status + ")");
    },
  };
}

/**
 * Ouvre la liste des blocs. Renvoie un objet : liste(), ajouter(), modifier(), supprimer(), et l'état de
 * l'enregistrement (rappel etat(texte, erreur)). Si la liste enregistrée ne s'ouvre pas, rien n'est réécrit.
 */
export async function ouvrir({ cle, intranet, csrf, etat }) {
  const s = stockage(intranet, csrf);
  let blocs = [];
  let reglages = {}; // autres réglages enregistrés avec les blocs (remplacements, speechmike…)
  let bloque = false;
  try {
    const p = await s.lire();
    if (p) {
      const d = await dechiffrer(cle, p);
      blocs = Array.isArray(d.blocs) ? d.blocs.filter((b) => b && TYPES[b.cat] && typeof b.titre === "string" && typeof b.texte === "string") : [];
      for (const [k, v] of Object.entries(d)) if (k !== "v" && k !== "blocs") reglages[k] = v;
    }
  } catch (e) {
    bloque = true;
    etat("Blocs indisponibles : " + (e.message || "liste illisible") + ". Rien ne sera modifié.", true);
  }
  let file = Promise.resolve();
  function enregistrer() {
    if (bloque) return;
    const copie = blocs.map((b) => ({ ...b }));
    const autres = JSON.parse(JSON.stringify(reglages));
    etat("Enregistrement…");
    file = file.then(async () => {
      try { await s.ecrire(await chiffrer(cle, { v: 1, ...autres, blocs: copie })); etat("Enregistré, chiffré" + (intranet ? " dans ce navigateur" : "")); }
      catch (e) { etat("Échec de l'enregistrement : " + e.message, true); }
    });
  }
  const verifier = (b, id) => {
    if (bloque) return "La liste n'a pas pu être ouverte : modification impossible.";
    if (!TYPES[b.cat]) return "Choisissez Technique ou Compte rendu.";
    if (!b.texte.trim()) return "Le texte du bloc est vide.";
    if (b.texte.length > MAX_TEXTE) return "Texte trop long (" + MAX_TEXTE + " caractères au plus).";
    return refusTitre(b.titre, blocs, id);
  };
  return {
    bloque: () => bloque,
    /** Efface tout (blocs et réglages) sur le serveur ou dans ce navigateur, après les enregistrements en cours. */
    async effacer() {
      await file;
      await s.effacer();
      blocs = [];
      reglages = {};
      bloque = false;
      etat("Blocs et réglages effacés.");
    },
    /** Réglage personnel enregistré avec les blocs (copie), ou undefined. */
    reglage: (k) => (reglages[k] === undefined ? undefined : JSON.parse(JSON.stringify(reglages[k]))),
    regler(k, v) {
      if (bloque) return "La liste n'a pas pu être ouverte : modification impossible.";
      reglages[k] = JSON.parse(JSON.stringify(v));
      enregistrer();
      return null;
    },
    liste: () => blocs.slice(),
    ajouter(b) {
      if (blocs.length >= MAX_BLOCS) return MAX_BLOCS + " blocs au plus.";
      const refus = verifier(b);
      if (refus) return refus;
      blocs.push({ id: crypto.randomUUID(), cat: b.cat, titre: b.titre.trim(), texte: b.texte.replace(/\s+$/, "") });
      enregistrer();
      return null;
    },
    modifier(id, b) {
      const refus = verifier(b, id);
      if (refus) return refus;
      blocs = blocs.map((x) => (x.id === id ? { ...x, cat: b.cat, titre: b.titre.trim(), texte: b.texte.replace(/\s+$/, "") } : x));
      enregistrer();
      return null;
    },
    supprimer(id) {
      if (bloque) return;
      blocs = blocs.filter((x) => x.id !== id);
      enregistrer();
    },
  };
}
