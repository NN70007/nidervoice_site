// Interface de la page de dictée : déverrouillage, barre de dictée, insertion du texte au curseur,
// copier / effacer (avec annulation), blocs de texte préparés (avec parties [à compléter]), corrections automatiques,
// mots douteux soulignés, boutons du SpeechMike, fenêtres « commandes » et « réglages », mode nuit, moniteur réseau.
// Ne fait PAS : aucun accès réseau ici (modèle : moteur.js ; blocs chiffrés : blocs.js ; lecture d'image : ocr.js) ;
// le texte dicté n'est enregistré nulle part.
// Données : le texte de la feuille (dans la page seulement) ; préférences d'affichage (thème, taille) dans ce navigateur.
import * as moteur from "./moteur.js?v=2"; // ?v= : seulement pour sortir des anciens caches (fichiers revérifiés depuis le 30/11)
import { reseau } from "./reseau.js?v=2";
import * as retours from "./retours.js?v=2";
import * as blocs from "./blocs.js?v=1";
import * as ocr from "./ocr.js?v=1";
import * as remp from "./remplacements.js?v=1";
import * as soulignes from "./soulignes.js?v=1";
import * as fantomes from "./fantome.js?v=1";
import * as sm from "./speechmike.js?v=1";
import * as accords from "./accords.js?v=1";
import * as mef from "./mise-en-forme.js?v=1";

const $ = (id) => document.getElementById(id);
const feuille = $("text");
const csrf = $("app").dataset.csrf;
let pret = false; // modèle chargé
let arreter = null; // fonction d'arrêt pendant une dictée
let enCours = false; // démarrage ou arrêt en cours
let derniere = { valeur: null, pos: -1 }; // état de la feuille juste après la dernière insertion
let interne = false; // vrai pendant une insertion faite par la dictée
let modele = "";

/* ---------- Préférences d'affichage ---------- */

const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } };

function appliquerTheme(choix) {
  const racine = document.documentElement;
  if (choix === "dark" || choix === "light") racine.dataset.theme = choix; else delete racine.dataset.theme;
  const nuit = choix ? choix === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const b = $("theme");
  b.setAttribute("aria-pressed", String(nuit));
  b.title = nuit ? "Mode jour" : "Mode nuit";
  b.setAttribute("aria-label", b.title);
}
appliquerTheme(lire("nv-theme"));
$("theme").addEventListener("click", () => {
  const nuit = $("theme").getAttribute("aria-pressed") === "true";
  const choix = nuit ? "light" : "dark";
  ecrire("nv-theme", choix);
  appliquerTheme(choix);
  appliquerLum(lum);
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { appliquerTheme(lire("nv-theme")); appliquerLum(lum); });

/* Luminosité : tout s'assombrit, mais pas au même rythme. Le texte de la feuille ne perd que 8 % au plus. */
const GROUPES = [
  [0.8, ["--fond", "--feuille", "--barre", "--accent", "--toast", "--rec"]],
  [0.55, ["--lien", "--ok", "--alerte", "--vu-v", "--vu-j", "--vu-r", "--accent-tx", "--rec-tx"]],
  [0.3, ["--encre", "--toast-tx"]],
  [0.18, ["--doux", "--pale"]],
];
const TRAITS = ["--trait", "--accent-bord"];
let lum = Math.min(100, Math.max(0, Number(lire("nv-lum") ?? 100)));
function appliquerLum(valeur) {
  lum = valeur;
  const racine = document.documentElement.style;
  for (const [, noms] of GROUPES) for (const n of noms) racine.removeProperty(n);
  for (const n of [...TRAITS, "--encre-feuille", "--lum-logo"]) racine.removeProperty(n);
  const s = (100 - lum) / 100;
  if (s > 0) {
    const base = getComputedStyle(document.documentElement);
    const assombrir = (n, k) => racine.setProperty(n, "color-mix(in srgb, " + base.getPropertyValue(n).trim() + ", #000 " + Math.round(k * 100) + "%)");
    const encre = base.getPropertyValue("--encre").trim();
    for (const [f, noms] of GROUPES) for (const n of noms) assombrir(n, s * f);
    for (const n of TRAITS) racine.setProperty(n, "color-mix(in srgb, " + base.getPropertyValue(n).trim() + ", transparent " + Math.round(s * 80) + "%)");
    racine.setProperty("--encre-feuille", "color-mix(in srgb, " + encre + ", #000 " + Math.round(s * 8) + "%)");
    racine.setProperty("--lum-logo", String((1 - s * 0.6).toFixed(2)));
  }
  $("lum").value = String(lum);
  $("lumTx").textContent = lum + " %";
}
appliquerLum(lum);
$("lum").addEventListener("input", () => { appliquerLum(Number($("lum").value)); ecrire("nv-lum", String(lum)); });

let taille = Number(lire("nv-taille")) || 18;
function appliquerTaille(t) {
  taille = Math.min(28, Math.max(14, t));
  feuille.style.setProperty("--taille", taille + "px");
  $("taille").textContent = taille + " px";
  $("rgApercu").style.fontSize = taille + "px";
  ecrire("nv-taille", String(taille));
}
appliquerTaille(taille);
$("moins").addEventListener("click", () => appliquerTaille(taille - 2));
$("plus").addEventListener("click", () => appliquerTaille(taille + 2));

/* ---------- Fenêtres ---------- */

for (const [bouton, fenetre] of [["aideBtn", "aide"], ["reglagesBtn", "reglages"], ["reseau", "reseauFen"]]) {
  $(bouton).addEventListener("click", () => { if (fenetre === "reseauFen") remplirReseau(); $(fenetre).showModal(); });
}
/* Réglages : quatre sections, une seule visible (onglets, flèches du clavier). */
const rgOnglets = [...document.querySelectorAll(".rg-nav [role=tab]")];
function rgMontrer(o, focus) {
  for (const x of rgOnglets) {
    const actif = x === o;
    x.setAttribute("aria-selected", String(actif));
    x.tabIndex = actif ? 0 : -1;
    $(x.getAttribute("aria-controls")).hidden = !actif;
  }
  if (focus) o.focus();
}
rgOnglets.forEach((o, i) => {
  o.addEventListener("click", () => rgMontrer(o));
  o.addEventListener("keydown", (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); rgMontrer(rgOnglets[(i + d + rgOnglets.length) % rgOnglets.length], true); }
  });
});

/* Fenêtres ouvertes depuis les Réglages : une flèche « Réglages » ramène au menu, sur la même section. */
function depuisReglages(id) {
  $("reglages").close();
  $(id).querySelector("[data-retour]").classList.remove("cache");
  $(id).showModal();
}
function ouvrirSeule(id) {
  const r = $(id).querySelector("[data-retour]");
  if (r) r.classList.add("cache");
  $(id).showModal();
}
for (const b of document.querySelectorAll("[data-retour]")) {
  b.addEventListener("click", () => { b.closest("dialog").close(); $("reglagesBtn").click(); });
}

for (const f of document.querySelectorAll("dialog")) {
  f.addEventListener("click", (e) => { if (e.target === f || e.target.closest("[data-fermer]")) f.close(); });
  f.addEventListener("close", () => feuille.focus());
}

let minuterieToast = 0;
function message(texte, annuler, libelle = "Annuler") {
  $("toastTx").textContent = texte;
  $("toastBtn").textContent = libelle;
  $("toastBtn").classList.toggle("cache", !annuler);
  $("toastBtn").onclick = () => { annuler(); $("toast").classList.add("cache"); };
  $("toast").classList.remove("cache");
  clearTimeout(minuterieToast);
  minuterieToast = setTimeout(() => $("toast").classList.add("cache"), annuler ? 8000 : 2500);
}

function erreur(texte) {
  $("errBox").textContent = texte;
  $("errBox").classList.remove("cache");
}

/* ---------- Insertion du texte au curseur ---------- */

/** Ajoute un morceau au texte qui précède, avec les espaces de la ponctuation française. */
function joindre(avant, ajout) {
  if (!ajout) return avant;
  if (/^[,.…)\]]/.test(ajout)) return avant.replace(/[ \t]+$/, "") + ajout;
  if (/^[ \t]/.test(ajout)) return avant === "" || /\s$/.test(avant) ? avant + ajout.replace(/^[ \t]+/, "") : avant + ajout;
  if (/^\n/.test(ajout)) return avant.replace(/[ \t]+$/, "") + ajout;
  return avant && !/\s$/.test(avant) ? avant + " " + ajout : avant + ajout;
}

/** Commande « effacer ça » : retire la dernière phrase du texte qui précède le curseur. */
function sansDernierePhrase(t) {
  const e = t.replace(/\s+$/, "");
  const k = e.slice(0, -1).search(/[.!?…\n][^.!?…\n]*$/);
  return k < 0 ? "" : e.slice(0, k + 1) + (e[k] === "\n" ? "" : " ");
}

/** Remplace feuille[de, a) par texte, en gardant l'annulation du navigateur (Ctrl+Z) quand c'est possible. */
function remplacer(de, a, texte) {
  let fait = false;
  if (document.activeElement === feuille) {
    feuille.setSelectionRange(de, a);
    fait = texte ? document.execCommand("insertText", false, texte) : de === a || document.execCommand("delete");
  }
  if (!fait) feuille.setRangeText(texte, de, a, "end");
}

function inserer(brut, douteux = []) {
  const valeur = feuille.value;
  const debut = feuille.selectionStart, fin = feuille.selectionEnd;
  let avant = valeur.slice(0, debut);
  const apres = valeur.slice(fin);
  // Curseur déplacé ou texte modifié depuis la dernière insertion : la mise en forme repart du texte réel.
  if (!(valeur === derniere.valeur && debut === fin && debut === derniere.pos)) moteur.reinitialiser(avant);
  const r = moteur.mettreEnForme(brut, true);
  if (!r.text && !(r.actions || []).length) return;
  for (const a of r.actions || []) if (a === "delete_last_sentence") avant = sansDernierePhrase(avant);
  if (r.text && accordsActifs()) {
    const ac = accords.accorder(avant, r.text);
    r.text = ac.texte; // seules les corrections sûres sont appliquées ; les accords incertains ne sont plus soulignés
  }
  let nouveau = joindre(avant, r.text);
  if (nouveau !== avant && apres && /^[\p{L}\p{N}(«]/u.test(apres) && !/\s$/.test(nouveau)) nouveau += " ";
  if (nouveau !== valeur.slice(0, debut) || fin > debut) {
    let k = 0;
    const lim = Math.min(debut, nouveau.length);
    while (k < lim && nouveau[k] === valeur[k]) k++;
    interne = true;
    try { remplacer(k, fin, nouveau.slice(k)); } finally { interne = false; }
    retours.dicte(k, nouveau.length, nouveau.slice(k), feuille.value);
    if (soulignerActif()) souligne.ajouter(douteux, k, nouveau.length);
    fantome.eclairer(k, nouveau.length);
  }
  derniere = { valeur: feuille.value, pos: feuille.selectionEnd };
}

/* ---------- Dictée ---------- */

/* Témoin du micro : 16 témoins, vert jusqu'à -18 dB, jaune jusqu'à -9 dB, rouge au-delà (échelle de -48 à 0 dB). */
const temoins = [...$("niveau").children];
let niveauVise = 0, niveauAffiche = 0, niveauImage = 0;
function afficherNiveau(n) {
  const db = 20 * Math.log10(Math.max(n / 8, 1e-5)); // moteur.js envoie min(1, rms × 8)
  niveauVise = n > 0 ? Math.min(1, Math.max(0, (db + 48) / 48)) : 0;
  if (niveauImage) return;
  niveauImage = requestAnimationFrame(() => {
    niveauImage = 0;
    niveauAffiche = Math.max(niveauVise, niveauAffiche * 0.8); // monte vite, redescend doucement
    const allumes = Math.round(niveauAffiche * temoins.length);
    temoins.forEach((t, i) => t.classList.toggle("allume", i < allumes));
  });
}

function etat(texte) { $("state").textContent = texte; }

async function basculer() {
  if (!pret || enCours) return;
  enCours = true;
  $("errBox").classList.add("cache");
  if (!arreter) {
    reseau.debutDictee();
    try {
      moteur.reinitialiser(feuille.value.slice(0, feuille.selectionStart));
      derniere = { valeur: feuille.value, pos: feuille.selectionStart === feuille.selectionEnd ? feuille.selectionStart : -1 };
      arreter = await moteur.demarrer({
        morceau: (brut, douteux) => { fantome.effacer(); traiterMorceau(brut, douteux); },
        apercu: (brut) => { fantome.montrer(moteur.mettreEnForme(brut, false).text.trim()); },
        niveau: afficherNiveau,
        erreur,
      });
      $("rec").classList.add("on");
      $("niveau").classList.add("on");
      $("recTx").textContent = "Arrêter";
      etat("À l'écoute · le texte s'écrit au curseur");
    } catch (e) {
      reseau.finDictee();
      erreur("Micro inaccessible : " + e.message);
    } finally {
      enCours = false;
      feuille.focus();
    }
    return;
  }
  const f = arreter;
  arreter = null;
  $("rec").classList.remove("on");
  $("niveau").classList.remove("on");
  $("recTx").textContent = "Dicter";
  $("rec").disabled = true;
  etat("Fin de la transcription…");
  try {
    const t0 = performance.now();
    const duree = await f();
    etat("Prêt · " + Math.round(duree) + " s dictées, terminé " + ((performance.now() - t0) / 1000).toFixed(1).replace(".", ",") + " s après l'arrêt");
  } catch (e) {
    erreur("Erreur de transcription : " + e.message);
    etat("Erreur");
  } finally {
    reseau.finDictee();
    fantome.effacer();
    $("rec").disabled = false;
    enCours = false;
    feuille.focus();
  }
}

async function copier() {
  if (!feuille.value) return message("La feuille est vide.");
  let copie = true;
  try { await navigator.clipboard.writeText(feuille.value); } catch {
    feuille.focus(); feuille.select(); copie = document.execCommand("copy");
  }
  if (!copie) return message("La copie n'a pas fonctionné : sélectionnez le texte et faites Ctrl+C.");
  // Option « Vider la feuille après Copier » : seulement si la copie a réussi, avec « Annuler » pendant 8 s.
  if (viderApresCopie()) effacer("Texte copié, feuille vidée.");
  else message("Texte copié.");
}

function effacer(texte = "Texte effacé.") {
  const ancien = feuille.value;
  if (!ancien) return;
  feuille.focus();
  feuille.select();
  if (!document.execCommand("delete")) feuille.value = "";
  retours.modifie(feuille.value);
  message(texte, () => {
    feuille.value = ancien + feuille.value;
    retours.modifie(feuille.value);
    feuille.focus();
    feuille.setSelectionRange(ancien.length, ancien.length);
  });
}

$("rec").addEventListener("click", basculer);
$("copy").addEventListener("click", copier);
$("clear").addEventListener("click", () => effacer());
document.addEventListener("keydown", (e) => {
  if (e.key === "F2" && pret) { e.preventDefault(); basculer(); }
  if (e.key === "F4" && pret) { e.preventDefault(); copier(); }
});
addEventListener("beforeunload", (e) => { if (feuille.value.trim()) e.preventDefault(); });

/* ---------- Déconnexion après 60 minutes sans activité (postes partagés entre radiologues) ---------- */
// Avertit 2 minutes avant ; à l'échéance, efface la feuille et ferme la session (la clé du modèle quitte la mémoire).
const INACTIF_MS = 60 * 60 * 1000, PREAVIS_MS = 2 * 60 * 1000;
let derniereActivite = Date.now();
const activite = () => { if (!$("inactif").open) derniereActivite = Date.now(); };
for (const ev of ["keydown", "mousedown", "mousemove", "wheel", "touchstart"]) addEventListener(ev, activite, { passive: true, capture: true });
function sortir(raison) {
  if (!$("sortie")) { location.reload(); return; }
  feuille.value = "";
  $("sortieRaison").value = raison;
  $("sortie").submit();
}
setInterval(() => {
  if (arreter) derniereActivite = Date.now(); // une dictée en cours compte comme activité
  const reste = INACTIF_MS - (Date.now() - derniereActivite);
  if (reste <= 0) { sortir("inactif"); return; }
  if (reste <= PREAVIS_MS) {
    if (!$("inactif").open) $("inactif").showModal();
    const s = Math.ceil(reste / 1000);
    $("inactifReste").textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
}, 1000);
$("inactifLa").addEventListener("click", () => { derniereActivite = Date.now(); $("inactif").close(); });
$("inactifSortir").addEventListener("click", () => sortir(""));

/* ---------- Déverrouillage et phrase secrète ---------- */

$("unlock").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  $("unlockBtn").disabled = true;
  $("errBox").classList.add("cache");
  $("loadBox").classList.remove("cache");
  $("unlock").classList.add("ms-large");
  // Mise en service : 4 étapes réelles. L'étape « installation » couvre le moteur de dictée ET les moteurs de lecture
  // d'image choisis dans les réglages (chargés ici plutôt qu'à la première image). La barre couvre tout le processus.
  const etape = (k) => { for (let i = 0; i < 4; i++) $("ms" + i).className = i < k ? "fait" : i === k ? "en-cours" : ""; };
  const pct = (p) => { $("loadBar").style.width = p + "%"; $("loadPct").textContent = Math.round(p) + " %"; };
  const lecture = moteur.intranet ? [] : [...choixOcr]; // version intranet : pas de lecture d'image
  $("loadOcr").classList.toggle("cache", !lecture.length);
  const parts = Object.fromEntries(lecture.map((m) => [m, 0]));
  let dictee = 0, phaseDictee = 0, lectureFinie = !lecture.length, ocrLance = null, octetsDictee = 0;
  const octetsLecture = Object.fromEntries(lecture.map((m) => [m, 0]));
  const volume = () => {
    const mo = (octetsDictee + Object.values(octetsLecture).reduce((a, b) => a + b, 0)) / 1048576;
    $("loadVol").textContent = mo >= 1 ? Math.round(mo).toLocaleString("fr-FR") + " Mo chargés" : "";
  };
  $("loadVol").textContent = "";
  const poids = lecture.length ? 0.5 : 1;
  const afficher = () => {
    const ocr = lecture.length ? lecture.reduce((t, m) => t + parts[m], 0) / lecture.length : 0;
    const k = phaseDictee === 0 ? 0 : lectureFinie ? phaseDictee : 1;
    etape(k);
    pct(k <= 1 ? (k === 0 ? 0 : 4 + 86 * (dictee * poids + ocr * (1 - poids))) : k === 2 ? 92 : 97);
  };
  const lancerLecture = () => {
    if (ocrLance || !lecture.length) return;
    ocrLance = Promise.all(lecture.map((m) => ocr.preparer(m, (x, o) => { parts[m] = Math.max(parts[m], Math.min(1, x)); if (o) octetsLecture[m] = Math.max(octetsLecture[m], o); volume(); afficher(); })
      .catch(() => { parts[m] = 1; }))) // échec : on continue ; le moteur se chargera à la première image
      .then(() => { lectureFinie = true; afficher(); });
  };
  $("loadBar").classList.remove("ok");
  $("loadTitre").textContent = "Mise en service de NiderVoice";
  etape(0); pct(0);
  try {
    const phrase = $("phrase").value;
    $("phrase").value = "";
    const info = await moteur.deverrouiller(phrase, (faits, total, cache, phase, octets) => {
      if (phase === "micro") phaseDictee = 3;
      else if (phase === "demarrage") phaseDictee = 2;
      else { phaseDictee = 1; dictee = faits / total; if (octets) { octetsDictee = octets; volume(); } $("loadCache").classList.toggle("cache", !cache); }
      lancerLecture(); // la phrase est juste : les moteurs de lecture s'installent en même temps
      afficher();
    });
    lancerLecture();
    if (ocrLance) await ocrLance;
    for (let i = 0; i < 4; i++) $("ms" + i).className = "fait";
    pct(100); $("loadBar").classList.add("ok"); $("loadTitre").textContent = "Prêt à dicter";
    await new Promise((r) => setTimeout(r, 700));
    pret = true;
    modele = info.modele;
    $("unlock").classList.add("cache");
    $("work").classList.remove("cache");
    $("tech").textContent = "Moteur : processeur, " + reseau.pluriel(info.coeurs, "cœur") + (info.reduit ? " (mode réduit)" : "")
      + ". Modèle : " + info.modele + ". Commandes vocales : " + (info.miseEnForme ? "actives." : "indisponibles.");
    majReseau();
    feuille.focus();
    ouvrirBlocs();
  } catch (e) {
    erreur(e.message);
    $("loadBox").classList.add("cache");
    $("unlock").classList.remove("ms-large");
  } finally {
    $("unlockBtn").disabled = false;
  }
});

$("changeForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const p1 = $("p1").value, p2 = $("p2").value;
  if (p1 !== p2) { $("changeMsg").textContent = "Les deux phrases ne sont pas identiques."; return; }
  if (p1.length < 20) { $("changeMsg").textContent = "Au moins 20 caractères."; return; }
  if (moteur.intranet) { // pas d'envoi : le nouveau verrou est téléchargé, à déposer sur le serveur à la place de modele/cle.json
    const lien = document.createElement("a");
    lien.href = URL.createObjectURL(new Blob([await moteur.nouveauVerrou(p1)], { type: "application/json" }));
    lien.download = "cle.json";
    lien.click();
    setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
    $("changeMsg").textContent = "Nouveau verrou téléchargé : à remplacer dans modele/cle.json sur le serveur.";
    $("p1").value = ""; $("p2").value = "";
    return;
  }
  try {
    const echec = await moteur.changerPhrase(p1, csrf);
    $("changeMsg").textContent = echec ? "Échec de l'enregistrement (" + echec + ")." : "Nouvelle phrase enregistrée. L'ancienne ne fonctionne plus.";
    if (!echec) { $("p1").value = ""; $("p2").value = ""; }
  } catch (e) {
    $("changeMsg").textContent = e.message;
  }
});

/* ---------- Fiche de retour : mots corrigés à la main ---------- */

let attente = 0;
feuille.addEventListener("input", () => {
  if (interne) return;
  retours.modifie(feuille.value);
  clearTimeout(attente);
  attente = setTimeout(majFiche, 1500);
});

function majFiche() {
  const n = retours.actualiser();
  proposerRemplacement();
  if (moteur.intranet) return; // version intranet : aucun envoi, pas de fiche
  $("fiche").classList.toggle("cache", n === 0);
  $("ficheTx").textContent = reseau.pluriel(n, "mot") + " à apprendre";
  if ($("ficheFen").open) remplirFiche();
}

function remplirFiche() {
  const paires = retours.liste();
  $("ficheVide").classList.toggle("cache", paires.length > 0);
  $("ficheListe").replaceChildren(...paires.map((x) => {
    const li = document.createElement("li");
    const lab = document.createElement("label");
    const c = document.createElement("input");
    c.type = "checkbox";
    c.checked = x.coche;
    c.addEventListener("change", () => { retours.cocher(x.cle, c.checked); majEnvoi(); });
    const t = document.createElement("span");
    const e = document.createElement(x.ecrit ? "s" : "i");
    e.textContent = x.ecrit || "ajouté";
    const v = document.createElement("b");
    v.textContent = x.voulu;
    t.append(e, " → ", v);
    lab.append(c, t);
    if (x.nomPropre) {
      const a = document.createElement("small");
      a.textContent = "Majuscule : seulement un nom de maladie, de signe ou de classification, jamais une personne.";
      lab.append(a);
    }
    const r = document.createElement("button");
    r.type = "button";
    r.className = "icone petit";
    r.textContent = "×";
    r.title = "Retirer de la liste";
    r.setAttribute("aria-label", r.title);
    r.addEventListener("click", () => { retours.retirer(x.cle); majFiche(); remplirFiche(); });
    li.append(lab, r);
    return li;
  }));
  majEnvoi();
}

function majEnvoi() {
  const n = retours.liste().filter((x) => x.coche).length;
  $("ficheEnvoyer").disabled = n === 0 || !!arreter;
  $("ficheEnvoyer").textContent = n ? "Envoyer " + reseau.pluriel(n, "mot") + " coché" + (n > 1 ? "s" : "") : "Cochez les mots à envoyer";
}

if (!moteur.intranet) { // version intranet : pas de fiche de retour
  $("fiche").addEventListener("click", () => { majFiche(); remplirFiche(); $("ficheMsg").textContent = ""; ouvrirSeule("ficheFen"); });
  $("ficheOuvrir").addEventListener("click", () => { majFiche(); remplirFiche(); $("ficheMsg").textContent = ""; depuisReglages("ficheFen"); });
  $("ficheAjout").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (retours.ajouter($("ajEcrit").value, $("ajVoulu").value)) {
      $("ajEcrit").value = ""; $("ajVoulu").value = ""; $("ficheMsg").textContent = "";
      majFiche(); remplirFiche();
    } else {
      $("ficheMsg").textContent = "Refusé : 1 à 3 mots, 40 caractères au plus, sans chiffres.";
    }
  });
  $("ficheEnvoyer").addEventListener("click", async () => {
    $("ficheEnvoyer").disabled = true;
    try {
      const n = await retours.envoyer(csrf, $("app").dataset.pk, modele);
      $("ficheMsg").textContent = reseau.pluriel(n, "mot") + " envoyé" + (n > 1 ? "s" : "") + ", chiffré" + (n > 1 ? "s" : "") + " pour le PC d'entraînement.";
    } catch (e) {
      $("ficheMsg").textContent = e.message;
    }
    majFiche();
    remplirFiche();
  });
}

/* ---------- Moniteur réseau ---------- */

function majReseau() {
  const e = reseau.etat();
  const b = $("reseau");
  b.classList.remove("cache");
  b.classList.toggle("alerte", e.bloques > 0 || e.autresHotes.length > 0);
  let t;
  if (e.horsLigne) t = "Hors connexion · " + (pret ? "la dictée continue de fonctionner" : "le modèle ne peut pas être chargé");
  else if (e.dictees > 0) t = "Réseau : " + reseau.pluriel(e.pendantDictee, "échange") + " pendant la dictée";
  else t = "Réseau : " + reseau.pluriel(e.total, "échange") + (e.autresHotes.length ? ", avec " + e.hotes.length + " sites" : e.total > 1 ? ", tous avec " + location.host : ", avec " + location.host);
  if (!e.horsLigne && e.dernier) t += " · dernier " + e.dernier;
  if (e.bloques) t += " · " + reseau.pluriel(e.bloques, "tentative") + " bloquée" + (e.bloques > 1 ? "s" : "");
  $("reseauTx").textContent = t;
  if ($("reseauFen").open) remplirReseau();
}

function remplirReseau() {
  const e = reseau.etat();
  $("rDictee").textContent = e.dictees ? String(e.pendantDictee) : "—";
  $("rTotal").textContent = String(e.total);
  $("rBloques").textContent = String(e.bloques);
  $("rResume").textContent = (e.dictees ? reseau.pluriel(e.dictees, "dictée") + " depuis l'ouverture. " : "Aucune dictée pour l'instant. ")
    + "Sites contactés : " + (e.hotes.join(", ") || "aucun") + ". Reçu au total : " + reseau.octets(e.recu)
    + " (une partie peut venir du cache du navigateur)." + (e.horsLigne ? " Le navigateur est hors connexion." : "");
  const corps = $("rListe");
  corps.replaceChildren(...reseau.lignes().map((l) => {
    const tr = document.createElement("tr");
    for (const [v, n] of [[l.nature], [l.adresse], [String(l.nombre), 1], [l.recuTx, 1], [l.heure, 1]]) {
      const td = document.createElement("td");
      td.textContent = v;
      if (n) td.className = "n";
      tr.append(td);
    }
    return tr;
  }));
}

reseau.demarrer(majReseau);
majReseau();

/* ---------- Blocs de texte préparés ---------- */

let mesBlocs = null; // liste ouverte par blocs.ouvrir, ou null
let onglet = lire("nv-blocs-onglet") === "cr" ? "cr" : "tech";
let blocEdite = null; // id du bloc ouvert dans la fenêtre, ou null pour un nouveau

function etatBlocs(texte, probleme) {
  $("blocEtat").textContent = texte;
  $("blocEtat").classList.toggle("erreur", !!probleme);
}

async function ouvrirBlocs() {
  etatBlocs("Ouverture des blocs…");
  if (moteur.intranet) $("blocNote").textContent = "Les blocs sont chiffrés et gardés dans ce navigateur seulement : ils ne sont envoyés nulle part.";
  try {
    mesBlocs = await blocs.ouvrir({ cle: await moteur.cleBlocs(), intranet: moteur.intranet, csrf, etat: etatBlocs });
    if (!mesBlocs.bloque()) etatBlocs("");
  } catch (e) {
    etatBlocs("Blocs indisponibles : " + e.message, true);
  }
  afficherBlocs();
  appliquerSouligner();
}

/** Insère le texte d'un bloc au curseur, sur ses propres lignes. Le texte est copié tel quel ; sa première partie
 *  [à compléter] est ensuite sélectionnée. */
/** Ordre des blocs : « perso » (ordre choisi en glissant, enregistré chiffré avec les blocs) ou « alpha ». */
function triBlocs() {
  const alpha = (x, y) => x.titre.localeCompare(y.titre, "fr");
  if ((mesBlocs && mesBlocs.reglage("tri")) === "alpha") return alpha;
  const rang = new Map((mesBlocs && mesBlocs.reglage("ordre") || []).map((id, i) => [id, i]));
  const tous = mesBlocs ? mesBlocs.liste().map((b) => b.id) : [];
  const pos = (b) => rang.has(b.id) ? rang.get(b.id) : 1e6 + tous.indexOf(b.id); // nouveaux blocs à la fin
  return (x, y) => pos(x) - pos(y);
}

/** Bloc qui suit `id` dans l'ordre complet (toutes catégories), ou null. */
function suivantHorsOnglet(id) {
  const ids = mesBlocs.liste().sort(triBlocs()).map((b) => b.id);
  return ids[ids.indexOf(id) + 1] ?? null;
}

/** Place le bloc `id` juste avant `avant` (ou en fin de liste si null) et enregistre l'ordre. */
function deplacerBloc(id, avant) {
  const ids = mesBlocs.liste().sort(triBlocs()).map((b) => b.id).filter((x) => x !== id);
  const i = avant ? ids.indexOf(avant) : -1;
  ids.splice(i < 0 ? ids.length : i, 0, id);
  const err = mesBlocs.regler("ordre", ids);
  if (err) message(err);
  afficherBlocs();
}

function insererBloc(b) {
  const debut = Math.min(feuille.selectionStart, feuille.selectionEnd);
  insererLignes(b.texte, "Bloc « " + b.titre + " » inséré.");
  champSuivant(debut, feuille.selectionEnd);
}

/** Insère un texte tel quel au curseur, sur ses propres lignes, avec un message « Annuler ». */
function insererLignes(texteInsere, annonce) {
  feuille.focus();
  const valeur = feuille.value;
  const debut = feuille.selectionStart, fin = feuille.selectionEnd;
  const avant = valeur.slice(0, debut), apres = valeur.slice(fin);
  const ajout = (avant && !avant.endsWith("\n") ? "\n" : "") + texteInsere + (apres.startsWith("\n") ? "" : "\n");
  interne = true;
  try { remplacer(debut, fin, ajout); } finally { interne = false; }
  retours.modifie(feuille.value);
  moteur.reinitialiser(feuille.value.slice(0, feuille.selectionStart));
  derniere = { valeur: feuille.value, pos: feuille.selectionEnd };
  message(annonce, () => {
    feuille.value = valeur;
    retours.modifie(feuille.value);
    feuille.focus();
    feuille.setSelectionRange(debut, fin);
  });
}

/**
 * Morceau dicté : corrections automatiques d'abord ; « suivant » passe à la prochaine partie [à compléter] (s'il y en a) ;
 * « ajouter <nom d'un bloc> » insère le bloc ; le reste du morceau s'écrit normalement.
 */
function traiterMorceau(brut, douteux = []) {
  brut = remp.appliquer(brut, mesRemplacements());
  if (SUIVANT.has(blocs.simple(brut)) && champSuivant()) return;
  const c = mesBlocs ? blocs.commande(brut, mesBlocs.liste()) : null;
  if (!c) return inserer(brut, douteux);
  if (c.avant) inserer(c.avant, douteux);
  insererBloc(c.bloc);
  if (c.apres) traiterMorceau(c.apres, douteux);
}

/* ---------- Parties [à compléter] des blocs ---------- */

const CHAMP = /\[[^\[\]\n]{1,60}\]/g;
const SUIVANT = new Set(["suivant", "champ suivant", "suivante"]);

/** Sélectionne la prochaine partie [à compléter] à partir de « depuis » (sinon depuis le début). Renvoie vrai si trouvée.
 *  « jusque » limite la recherche (bloc qu'on vient d'insérer). */
function champSuivant(depuis = feuille.selectionEnd, jusque = Infinity) {
  const v = feuille.value;
  const trouver = (de) => { CHAMP.lastIndex = de; const m = CHAMP.exec(v); return m && m.index + m[0].length <= jusque ? m : null; };
  const m = trouver(depuis) || (jusque === Infinity ? trouver(0) : null);
  if (!m) return false;
  feuille.focus();
  feuille.setSelectionRange(m.index, m.index + m[0].length);
  derniere = { valeur: null, pos: -1 }; // la dictée suivante remplace la sélection et repart du texte réel
  return true;
}

feuille.addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || e.ctrlKey || e.altKey) return;
  e.preventDefault();
  if (e.shiftKey) return mettreEnFormeLignes("sansRetrait");
  CHAMP.lastIndex = 0;
  if (CHAMP.test(feuille.value)) champSuivant(feuille.selectionEnd); // d'abord les parties [à compléter] d'un bloc
  else mettreEnFormeLignes("retrait");
});

/* ---------- Mise en forme en texte brut (titres, puces, numéros, retraits) ---------- */
function mettreEnFormeLignes(nom) {
  feuille.focus();
  const r = mef[nom](feuille.value, feuille.selectionStart, feuille.selectionEnd);
  if (!r || feuille.value.slice(r.de, r.a) === r.texte) return;
  interne = true;
  try { remplacer(r.de, r.a, r.texte); } finally { interne = false; }
  retours.modifie(feuille.value, true); // une mise en forme n'est pas une correction de mot
  feuille.setSelectionRange(r.selDe, r.selA);
  if (pret) moteur.reinitialiser(feuille.value.slice(0, feuille.selectionStart));
  derniere = { valeur: feuille.value, pos: feuille.selectionEnd };
}
for (const b of document.querySelectorAll("[data-mef]")) {
  b.addEventListener("mousedown", (e) => e.preventDefault()); // garde le curseur et la sélection dans la feuille
  b.addEventListener("click", () => mettreEnFormeLignes(b.dataset.mef));
}
const RACCOURCIS_MEF = { t: "titre", p: "puces", n: "numeros" };
feuille.addEventListener("keydown", (e) => {
  const nom = e.ctrlKey && e.altKey && !e.shiftKey && RACCOURCIS_MEF[e.code.replace("Key", "").toLowerCase()];
  if (!nom) return;
  e.preventDefault();
  mettreEnFormeLignes(nom);
});

function afficherBlocs() {
  const liste = mesBlocs ? mesBlocs.liste() : [];
  const nb = (cat) => liste.filter((b) => b.cat === cat).length;
  $("nbTech").textContent = "(" + nb("tech") + ")";
  $("nbCr").textContent = "(" + nb("cr") + ")";
  for (const b of document.querySelectorAll(".onglets button")) b.setAttribute("aria-pressed", String(b.dataset.cat === onglet));
  const parOnglet = liste.filter((b) => b.cat === onglet).length;
  $("blocCherche").classList.toggle("cache", parOnglet <= 15 && !$("blocCherche").value); // la recherche n'apparaît qu'avec beaucoup de blocs
  const q = blocs.simple($("blocCherche").value);
  const vus = liste.filter((b) => b.cat === onglet && (!q || blocs.simple(b.titre + " " + b.texte).includes(q)))
    .sort(triBlocs());
  const glisser = !q && mesBlocs && !mesBlocs.bloque() && mesBlocs.reglage("tri") !== "alpha";
  $("blocListe").classList.toggle("deplacable", !!glisser);
  $("blocListe").replaceChildren(...vus.map((b) => {
    const li = document.createElement("li");
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "bloc";
    bouton.title = b.titre + "\n\n" + b.texte + "\n\nClic : insérer au curseur · dire « ajouter " + b.titre.toLowerCase() + " »";
    const titre = document.createElement("b");
    titre.textContent = b.titre;
    bouton.append(titre);
    // garde le curseur dans la feuille ; en « Mon ordre », le clic doit pouvoir lancer un glisser (la feuille garde alors sa sélection)
    if (!glisser) bouton.addEventListener("mousedown", (e) => e.preventDefault());
    bouton.addEventListener("click", () => insererBloc(b));
    const modifier = document.createElement("button");
    modifier.type = "button";
    modifier.className = "icone petit modif";
    modifier.title = "Modifier « " + b.titre + " »";
    modifier.setAttribute("aria-label", modifier.title);
    modifier.textContent = "✎";
    modifier.addEventListener("click", () => ouvrirFenetreBloc(b));
    li.append(bouton, modifier);
    if (glisser) {
      li.draggable = true;
      li.dataset.id = b.id;
      li.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/x-nv-bloc", b.id); e.dataTransfer.effectAllowed = "move"; li.classList.add("glisse"); });
      li.addEventListener("dragend", () => li.classList.remove("glisse"));
      li.addEventListener("dragover", (e) => { if (e.dataTransfer.types.includes("text/x-nv-bloc")) { e.preventDefault(); li.classList.add("cible"); } });
      li.addEventListener("dragleave", () => li.classList.remove("cible"));
      li.addEventListener("drop", (e) => {
        li.classList.remove("cible");
        const id = e.dataTransfer.getData("text/x-nv-bloc");
        if (!id || id === b.id) return;
        e.preventDefault();
        const ordre = vus.map((x) => x.id);
        // vers le bas : se place après la cible ; vers le haut : avant
        const apres = ordre.indexOf(id) < ordre.indexOf(b.id);
        deplacerBloc(id, apres ? (ordre[ordre.indexOf(b.id) + 1] ?? suivantHorsOnglet(b.id)) : b.id);
      });
      bouton.addEventListener("keydown", (e) => { // Alt + flèche : déplacer au clavier
        if (!e.altKey || !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        const ordre = vus.map((x) => x.id), k = ordre.indexOf(b.id);
        const haut = e.key === "ArrowUp" || e.key === "ArrowLeft";
        if (haut && k > 0) deplacerBloc(b.id, ordre[k - 1]);
        else if (!haut && k < ordre.length - 1) deplacerBloc(b.id, ordre[k + 2] ?? suivantHorsOnglet(ordre[k + 1]));
        else return;
        document.querySelector('.blocliste li[data-id="' + b.id + '"] .bloc')?.focus();
      });
    }
    return li;
  }));
  const vide = !vus.length;
  $("blocVide").classList.toggle("cache", !vide);
  $("blocVide").textContent = !mesBlocs ? "" : q ? "Aucun bloc ne correspond."
    : "Aucun bloc " + (onglet === "tech" ? "de technique" : "de compte rendu") + " pour l'instant : « + Nouveau » pour en créer un.";
  $("blocNouveau").disabled = !mesBlocs || mesBlocs.bloque();
}

function ouvrirFenetreBloc(b) {
  blocEdite = b ? b.id : null;
  $("blocFenTitre").textContent = b ? "Modifier le bloc" : "Nouveau bloc";
  for (const r of document.querySelectorAll("input[name=blocCat]")) r.checked = r.value === (b ? b.cat : onglet);
  $("blocTitre").value = b ? b.titre : "";
  $("blocTexte").value = b ? b.texte : "";
  $("blocSupprimer").classList.toggle("cache", !b);
  $("blocMsg").textContent = "";
  $("blocFen").showModal();
  $("blocTitre").focus();
}

for (const b of document.querySelectorAll(".onglets button")) {
  b.addEventListener("click", () => { onglet = b.dataset.cat; ecrire("nv-blocs-onglet", onglet); afficherBlocs(); });
}
$("blocCherche").addEventListener("input", afficherBlocs);
$("blocNouveau").addEventListener("click", () => ouvrirFenetreBloc(null));
$("blocForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  if (!mesBlocs) return;
  const bloc = { cat: document.querySelector("input[name=blocCat]:checked").value, titre: $("blocTitre").value, texte: $("blocTexte").value };
  const refus = blocEdite ? mesBlocs.modifier(blocEdite, bloc) : mesBlocs.ajouter(bloc);
  if (refus) { $("blocMsg").textContent = refus; return; }
  onglet = bloc.cat;
  $("blocFen").close();
  afficherBlocs();
});
$("blocSupprimer").addEventListener("click", () => {
  const b = mesBlocs && mesBlocs.liste().find((x) => x.id === blocEdite);
  if (!b) return;
  mesBlocs.supprimer(b.id);
  $("blocFen").close();
  afficherBlocs();
  message("Bloc « " + b.titre + " » supprimé.", () => { mesBlocs.ajouter(b); afficherBlocs(); });
});
afficherBlocs();

/* ---------- Indication en image (lecture locale) ---------- */

if (moteur.intranet) document.querySelector(".ocr").classList.add("cache"); // version intranet : pas encore de moteurs de lecture d'image sur le serveur
const choixOcr = new Set((lire("nv-ocr-moteurs") || "tesseract").split(",").filter((m) => ocr.MOTEURS[m]));
let imageOcr = null; // { fichier, url } de l'image en cours
let lectureOcr = 0; // numéro de la lecture en cours (une nouvelle image annule l'affichage des anciennes)

function resumeMoteurs() {
  $("ocrMoteursTx").textContent = [...choixOcr].map((m) => ocr.MOTEURS[m].nom).join(", ") || "aucun";
}
$("ocrChanger").addEventListener("click", () => {
  const ouvert = $("ocrChoix").classList.toggle("cache") === false;
  $("ocrChanger").setAttribute("aria-expanded", String(ouvert));
  $("ocrChanger").textContent = ouvert ? "fermer" : "changer";
});
$("ocrChoix").replaceChildren(...Object.entries(ocr.MOTEURS).map(([id, m]) => {
  const l = document.createElement("label");
  const c = document.createElement("input");
  c.type = "checkbox";
  c.checked = choixOcr.has(id);
  c.addEventListener("change", () => {
    if (c.checked) choixOcr.add(id); else choixOcr.delete(id);
    ecrire("nv-ocr-moteurs", [...choixOcr].join(","));
    resumeMoteurs();
  });
  const nom = document.createElement("b");
  nom.textContent = m.nom;
  l.append(c, nom, " " + m.detail + " · " + m.taille);
  return l;
}));
resumeMoteurs();

function oublierImage() {
  lectureOcr++;
  if (imageOcr) URL.revokeObjectURL(imageOcr.url);
  imageOcr = null;
  $("ocrImg").removeAttribute("src");
  $("ocrApercu").classList.add("cache");
  $("ocrResultats").replaceChildren();
}

function insererIndication(texte) {
  insererLignes("Indication :\n" + texte, "Indication insérée.");
  oublierImage();
}

async function lireImage(fichier) {
  if (!pret) return;
  const moteurs = [...choixOcr];
  if (!moteurs.length) return message("Cochez au moins un moteur de lecture.");
  oublierImage();
  const ici = lectureOcr;
  imageOcr = { fichier, url: URL.createObjectURL(fichier) };
  $("ocrImg").src = imageOcr.url;
  $("ocrApercu").classList.remove("cache");
  const seul = moteurs.length === 1;
  for (const m of moteurs) {
    const li = document.createElement("li");
    const tete = document.createElement("div");
    tete.className = "tete";
    const nom = document.createElement("b");
    nom.textContent = ocr.MOTEURS[m].nom;
    const etatLi = document.createElement("span");
    etatLi.textContent = "lecture…";
    tete.append(nom, etatLi);
    const pre = document.createElement("pre");
    li.append(tete, pre);
    $("ocrResultats").append(li);
    const t0 = performance.now();
    const suivi = (_, part, recu, total) => {
      if (lectureOcr !== ici) return;
      etatLi.textContent = total ? "premier chargement " + Math.round(100 * (part || 0)) + " % (" + reseau.octets(total) + ", une seule fois)"
        : "préparation…";
    };
    try {
      const texte = await ocr.lire(m, fichier, suivi);
      if (lectureOcr !== ici) return;
      etatLi.textContent = (((performance.now() - t0) / 1000).toFixed(1)).replace(".", ",") + " s";
      pre.textContent = texte || "(rien lu)";
      if (!texte) continue;
      if (seul) { insererIndication(texte); return; }
      const b = document.createElement("button");
      b.type = "button";
      b.className = "bouton leger petit";
      b.textContent = "Insérer ce texte";
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => insererIndication(texte));
      li.append(b);
    } catch (e) {
      if (lectureOcr !== ici) return;
      etatLi.textContent = "échec";
      pre.textContent = e?.message || String(e);
    }
  }
}

const imageDe = (liste) => [...(liste || [])].find((f) => f.type && f.type.startsWith("image/"));
document.addEventListener("paste", (e) => {
  const f = imageDe(e.clipboardData?.files);
  if (f && pret) { e.preventDefault(); lireImage(f); }
});
for (const cible of [$("ocrDepot"), feuille]) {
  cible.addEventListener("dragover", (e) => { if ([...e.dataTransfer.items].some((i) => i.type.startsWith("image/"))) { e.preventDefault(); $("ocrDepot").classList.add("survol"); } });
  cible.addEventListener("dragleave", () => $("ocrDepot").classList.remove("survol"));
  cible.addEventListener("drop", (e) => {
    const f = imageDe(e.dataTransfer.files);
    $("ocrDepot").classList.remove("survol");
    if (f) { e.preventDefault(); lireImage(f); }
  });
}
$("ocrDepot").addEventListener("click", () => {
  const choix = document.createElement("input");
  choix.type = "file";
  choix.accept = "image/*";
  choix.addEventListener("change", () => { if (choix.files[0]) lireImage(choix.files[0]); });
  choix.click();
});
$("ocrDepot").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("ocrDepot").click(); } });
$("ocrFermer").addEventListener("click", oublierImage);

/* ---------- Mots douteux soulignés ---------- */

const souligne = soulignes.creer(feuille, $("calque"));
// Bulle d'explication au survol d'un mot souligné (le calque ne reçoit pas la souris : on compare la position).
let survolImage = 0, survolXY = null;
feuille.addEventListener("mousemove", (e) => {
  survolXY = [e.clientX, e.clientY];
  if (survolImage) return;
  survolImage = requestAnimationFrame(() => {
    survolImage = 0;
    const [x, y] = survolXY, bulle = $("bulleDoute");
    const visible = !$("calque").classList.contains("cache") && !feuille.parentElement.classList.contains("provisoire-actif");
    let cible = null;
    if (visible) for (const m of $("calque").querySelectorAll("mark")) {
      for (const r of m.getClientRects()) if (x >= r.left && x <= r.right && y >= r.top - 2 && y <= r.bottom + 6) { cible = r; break; }
      if (cible) break;
    }
    if (!cible) { bulle.classList.add("cache"); return; }
    const cadre = feuille.parentElement.getBoundingClientRect();
    bulle.style.left = (cible.left + cible.width / 2 - cadre.left) + "px";
    bulle.style.top = (cible.top - cadre.top - 10) + "px";
    bulle.classList.remove("cache");
  });
});
feuille.addEventListener("mouseleave", () => $("bulleDoute").classList.add("cache"));
feuille.addEventListener("input", () => $("bulleDoute").classList.add("cache"));
const fantome = fantomes.creer(feuille, $("fantome"));
let derniereVue = feuille.value;
setInterval(() => { if (feuille.value !== derniereVue) { derniereVue = feuille.value; souligne.suivre(derniereVue); } }, 250);

/* ---------- Corrections automatiques ---------- */

const proposees = new Set(); // paires déjà proposées pendant cette séance
function mesRemplacements() { return (mesBlocs && mesBlocs.reglage("remplacements")) || []; }

function ajouterRemplacement(ecrit, voulu, origine = "correction") {
  if (!mesBlocs) return "Les réglages ne sont pas encore ouverts.";
  const liste = mesRemplacements();
  const refus = remp.refus(ecrit, voulu, liste, moteur.motCourant);
  if (refus) return refus;
  liste.push({ ecrit: ecrit.trim(), voulu: voulu.trim(), origine });
  return mesBlocs.regler("remplacements", liste);
}

/** Après une correction à la main : propose une fois « toujours remplacer » pour la dernière paire repérée. */
function proposerRemplacement() {
  if (!mesBlocs || mesBlocs.bloque()) return;
  const deja = new Set(mesRemplacements().map((p) => p.ecrit.toLowerCase()));
  const p = retours.liste().reverse().find((x) => x.ecrit && !proposees.has(x.cle) && !deja.has(x.ecrit.toLowerCase())
    && !remp.refus(x.ecrit, x.voulu, [], moteur.motCourant));
  if (!p) return;
  proposees.add(p.cle);
  const accepter = () => {
    const refus = ajouterRemplacement(p.ecrit, p.voulu);
    message(refus || "C'est noté : « " + p.ecrit + " » sera remplacé dès qu'il est dicté.");
    remplirRemplacements();
  };
  // Bulle au-dessus du mot corrigé (dernière occurrence avant le curseur) ; sinon, message en bas de l'écran.
  const v = feuille.value, fin = feuille.selectionStart;
  let i = v.lastIndexOf(p.voulu, fin);
  if (i < 0) i = v.indexOf(p.voulu);
  const r = i >= 0 ? fantome.position(i, i + p.voulu.length) : null;
  if (!r) { message("Toujours écrire « " + p.voulu + " » au lieu de « " + p.ecrit + " » ?", accepter, "Oui, toujours"); return; }
  const tx = $("propTx");
  tx.replaceChildren("Toujours écrire ", Object.assign(document.createElement("b"), { textContent: p.voulu }), " au lieu de ",
    Object.assign(document.createElement("b"), { textContent: p.ecrit }), " ?");
  const bulle = $("propCorr"), cadre = feuille.parentElement.getBoundingClientRect();
  const dessous = r.top - cadre.top < 60; // trop près du haut de la feuille : la bulle passe sous le mot
  bulle.classList.toggle("dessous", dessous);
  bulle.style.left = Math.max(8, r.left + r.width / 2 - cadre.left) + "px";
  bulle.style.top = (dessous ? r.bottom - cadre.top + 10 : r.top - cadre.top - 10) + "px";
  bulle.classList.remove("cache");
  clearTimeout(minuterieProp);
  const fermer = () => { bulle.classList.add("cache"); clearTimeout(minuterieProp); };
  $("propOui").onclick = () => { fermer(); accepter(); feuille.focus(); };
  $("propNon").onclick = () => { fermer(); feuille.focus(); };
  minuterieProp = setTimeout(fermer, 12000);
}
let minuterieProp = 0;
feuille.addEventListener("scroll", () => $("propCorr").classList.add("cache"));

/* ---------- Mon dictionnaire (corrections personnelles et commandes calibrées) ---------- */

const ORIGINES = { correction: "correction", calibrage: "commande", import: "importé" };
function remplirRemplacements() {
  const liste = mesRemplacements();
  const n = liste.length;
  $("dicoResume").textContent = n ? reseau.pluriel(n, "entrée") : "vide pour l'instant";
  $("dicoNombre").textContent = reseau.pluriel(n, "entrée");
  $("rempVide").classList.toggle("cache", n > 0);
  const q = $("dicoCherche").value.trim().toLowerCase();
  const vus = liste.filter((p) => !q || p.ecrit.toLowerCase().includes(q) || p.voulu.toLowerCase().includes(q))
    .sort((x, y) => x.voulu.localeCompare(y.voulu, "fr") || x.ecrit.localeCompare(y.ecrit, "fr"));
  $("rempListe").replaceChildren(...vus.map((p) => {
    const li = document.createElement("li");
    const t = document.createElement("span");
    const e = document.createElement("s");
    e.textContent = p.ecrit;
    const v = document.createElement("b");
    v.textContent = p.voulu;
    t.append(e, " → ", v);
    t.style.flex = "1";
    const o = document.createElement("span");
    o.className = "origine";
    o.textContent = ORIGINES[p.origine] || "correction";
    const r = document.createElement("button");
    r.type = "button";
    r.className = "icone petit";
    r.textContent = "×";
    r.title = "Ne plus remplacer « " + p.ecrit + " »";
    r.setAttribute("aria-label", r.title);
    r.addEventListener("click", () => {
      mesBlocs.regler("remplacements", mesRemplacements().filter((x) => x.ecrit !== p.ecrit));
      remplirRemplacements();
    });
    li.append(t, o, r);
    return li;
  }));
}

$("rempAjout").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const refus = ajouterRemplacement($("rempEcrit").value, $("rempVoulu").value);
  $("rempMsg").textContent = refus || "Ajouté.";
  if (!refus) { $("rempEcrit").value = ""; $("rempVoulu").value = ""; }
  remplirRemplacements();
});
$("dicoCherche").addEventListener("input", remplirRemplacements);
$("dicoOuvrir").addEventListener("click", () => {
  $("rempMsg").textContent = "";
  remplirRemplacements();
  depuisReglages("dicoFen");
});

/** Export en CSV (séparateur « ; », lisible par Excel). Le fichier contient seulement les paires du dictionnaire. */
const champCsv = (t) => (/[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t);
$("dicoExport").addEventListener("click", () => {
  const liste = mesRemplacements();
  if (!liste.length) { $("rempMsg").textContent = "Le dictionnaire est vide."; return; }
  const lignes = ["écrit;voulu;origine", ...liste.map((p) => [p.ecrit, p.voulu, p.origine || "correction"].map(champCsv).join(";"))];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + lignes.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }));
  a.download = "nidervoice-dictionnaire-" + new Date().toISOString().slice(0, 10) + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  $("rempMsg").textContent = reseau.pluriel(liste.length, "entrée") + " exportée" + (liste.length > 1 ? "s" : "") + ".";
});

/** Import d'un CSV exporté (ou fait à la main : « écrit;voulu » par ligne). Chaque ligne passe par les mêmes règles. */
function lireCsv(texte) {
  const lignes = [];
  for (const l of texte.replace(/^﻿/, "").split(/\r?\n/)) {
    if (!l.trim()) continue;
    const champs = [];
    let c = "", guill = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (guill) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') guill = false; else c += ch; }
      else if (ch === '"') guill = true;
      else if (ch === ";" || ch === "," || ch === "\t") { champs.push(c); c = ""; }
      else c += ch;
    }
    champs.push(c);
    lignes.push(champs.map((x) => x.trim()));
  }
  return lignes;
}
$("dicoImport").addEventListener("click", () => $("dicoFichier").click());
$("dicoFichier").addEventListener("change", async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = "";
  if (!f || !mesBlocs) return;
  if (f.size > 1048576) { $("rempMsg").textContent = "Fichier trop gros (1 Mo au plus)."; return; }
  const lignes = lireCsv(await f.text()).filter((l) => !(l[0] || "").toLowerCase().startsWith("écrit") && !(l[0] || "").toLowerCase().startsWith("ecrit"));
  const liste = mesRemplacements();
  let ajoutes = 0, ecartes = 0;
  for (const [ecrit = "", voulu = "", origine = ""] of lignes) {
    if (remp.refus(ecrit, voulu, liste, moteur.motCourant)) { ecartes++; continue; }
    liste.push({ ecrit: ecrit.trim(), voulu: voulu.trim(), origine: origine === "calibrage" ? "calibrage" : "import" });
    ajoutes++;
  }
  const err = ajoutes ? mesBlocs.regler("remplacements", liste) : null;
  $("rempMsg").textContent = err || (reseau.pluriel(ajoutes, "entrée") + " importée" + (ajoutes > 1 ? "s" : "")
    + (ecartes ? ", " + reseau.pluriel(ecartes, "ligne") + " écartée" + (ecartes > 1 ? "s" : "") + " (doublon, chiffre, mot courant ou trop long)" : "") + ".");
  remplirRemplacements();
});

/* ---------- Calibrage des commandes : la dictée écoute chaque commande trois fois ; les variantes mal reconnues
   deviennent des entrées du dictionnaire (« deux poings » → « deux points »). Aucun son n'est conservé. ---------- */

const COMMANDES = ["point", "virgule", "deux points", "point-virgule", "point d'interrogation", "point d'exclamation",
  "ouvrez la parenthèse", "fermez la parenthèse", "à la ligne", "nouveau paragraphe", "effacer ça", "champ suivant"];
const normal = (t) => t.toLowerCase().replace(/[’']/g, "'").replace(/[.,;:!?()«»"]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
let calibrage = false;

/** Résultat gardé de chaque calibrage (date, prises bien reconnues), pour le retrouver en rouvrant la fenêtre. */
const mesCalibrages = () => (mesBlocs && mesBlocs.reglage("calibrage")) || {};
const dateCourte = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
function resumeCalibrage(c) {
  const r = mesCalibrages()[c];
  if (!r) return "";
  const variantes = mesRemplacements().filter((p) => p.origine === "calibrage" && p.voulu === c).map((p) => p.ecrit);
  return "Calibrée le " + dateCourte(r.le) + " · " + r.bien + " sur " + r.sur + " bien reconnue" + (r.bien > 1 ? "s" : "")
    + (variantes.length ? " · variante" + (variantes.length > 1 ? "s" : "") + " : « " + variantes.join(" », « ") + " »" : "");
}

function majCalResume() {
  const faites = COMMANDES.filter((c) => mesCalibrages()[c]).length;
  $("calResume").textContent = faites ? faites + " sur " + COMMANDES.length + " calibrées" : "Aucune calibrée pour l'instant";
}
$("calOuvrir").addEventListener("click", () => {
  $("calMsg").textContent = "";
  remplirCalibrage();
  depuisReglages("calFen");
});

function remplirCalibrage() {
  $("calListe").replaceChildren(...COMMANDES.map((c, i) => {
    const tr = document.createElement("tr");
    const nom = document.createElement("td");
    nom.textContent = "« " + c + " »";
    const res = document.createElement("td");
    res.className = "res";
    res.id = "calRes" + i;
    res.textContent = resumeCalibrage(c);
    const b = document.createElement("td");
    const bt = document.createElement("button");
    bt.type = "button";
    bt.className = "bouton leger petit";
    bt.textContent = mesCalibrages()[c] ? "Recalibrer" : "Calibrer";
    bt.addEventListener("click", () => calibrer(i, bt));
    b.append(bt);
    tr.append(nom, res, b);
    return tr;
  }));
}

/** Écoute une seule prise : s'arrête au premier passage reconnu (ou après 8 s). Renvoie le texte brut. */
function unePrise() {
  return new Promise(async (ok, ko) => {
    let fini = false, stop = null, minuterie = 0;
    const finir = async (texte) => {
      if (fini) return;
      fini = true;
      clearTimeout(minuterie);
      const s = stop; stop = null;
      if (s) try { await s(); } catch { /* arrêt du micro */ }
      ok(texte);
    };
    try {
      stop = await moteur.demarrer({
        morceau: (brut) => { if (brut && brut.trim()) finir(brut.trim()); },
        apercu: () => {},
        niveau: afficherNiveau,
        erreur: (m) => { if (!fini) { fini = true; ko(new Error(m)); } },
      });
      minuterie = setTimeout(() => finir(""), 8000);
    } catch (e) { ko(e); }
  });
}

async function calibrer(i, bouton) {
  if (calibrage) return;
  if (!pret) { $("calMsg").textContent = "Déverrouillez d'abord NiderVoice."; return; }
  if (arreter) { $("calMsg").textContent = "Arrêtez la dictée en cours avant de calibrer."; return; }
  calibrage = true;
  const commande = COMMANDES[i], res = $("calRes" + i);
  for (const b of $("calListe").querySelectorAll("button")) b.disabled = true;
  const entendus = [];
  try {
    for (let k = 1; k <= 3; k++) {
      res.textContent = "Dites « " + commande + " » (" + k + " sur 3)…";
      bouton.textContent = "J'écoute…";
      const t = await unePrise();
      if (t) entendus.push(t);
    }
    const variantes = [...new Set(entendus.map(normal))].filter((v) => v && v !== normal(commande));
    const ajouts = [], refus = [];
    for (const v of variantes) {
      const err = ajouterRemplacement(v, commande, "calibrage");
      (err ? refus : ajouts).push(v);
    }
    const bien = entendus.filter((t) => normal(t) === normal(commande)).length;
    if (entendus.length) mesBlocs.regler("calibrage", { ...mesCalibrages(), [commande]: { le: Date.now(), bien, sur: entendus.length } });
    res.textContent = !entendus.length ? "Rien entendu. Vérifiez le micro et recommencez."
      : (bien + " sur " + entendus.length + " bien reconnue" + (bien > 1 ? "s" : "")
        + (ajouts.length ? " · ajouté : « " + ajouts.join(" », « ") + " »" : "")
        + (refus.length ? " · non retenu : « " + refus.join(" », « ") + " » (chiffre, mot courant ou déjà présent)" : ""));
    remplirRemplacements();
  } catch (e) {
    res.textContent = "Micro inaccessible : " + e.message;
  } finally {
    afficherNiveau(0);
    bouton.textContent = mesCalibrages()[commande] ? "Recalibrer" : "Calibrer";
    for (const b of $("calListe").querySelectorAll("button")) b.disabled = false;
    calibrage = false;
  }
}

/* ---------- SpeechMike ---------- */

const ACTIONS = [["dicter", "Démarrer / arrêter la dictée"], ["arreter", "Arrêter la dictée"], ["copier", "Copier tout le texte"],
  ["champ", "Partie [à compléter] suivante"], ["rien", "Rien"]];
let smActif = false;

function smReglage() { return { ...sm.PAR_DEFAUT, ...((mesBlocs && mesBlocs.reglage("speechmike")) || {}) }; }

function smAfficher() {
  $("smBtn").setAttribute("aria-pressed", String(smActif));
  $("smTx").textContent = smActif ? "activé" : "désactivé";
  const noms = sm.micros();
  $("smEtat").textContent = !sm.disponible() ? "Ce navigateur ne peut pas lire les boutons du micro : utilisez Chrome ou Edge."
    : noms.length ? "Micro reconnu : " + noms.join(", ") + "." : "Aucun micro autorisé pour l'instant : cliquez sur « SpeechMike » dans la barre.";
}

function smRemplir() {
  const r = smReglage();
  const options = [...ACTIONS, ...(mesBlocs ? mesBlocs.liste().map((b) => ["bloc:" + b.id, "Insérer « " + b.titre + " »"]) : [])];
  const lignes = sm.BOUTONS.map(([nom, libelle]) => {
    const tr = document.createElement("tr");
    tr.dataset.bouton = nom;
    const a = document.createElement("td");
    a.textContent = libelle;
    const b = document.createElement("td");
    const s = document.createElement("select");
    s.setAttribute("aria-label", "Action du bouton " + libelle);
    for (const [v, l] of options) { const o = document.createElement("option"); o.value = v; o.textContent = l; s.append(o); }
    s.value = options.some(([v]) => v === r[nom]) ? r[nom] : "rien";
    s.addEventListener("change", () => {
      const refus = mesBlocs ? mesBlocs.regler("speechmike", { ...smReglage(), [nom]: s.value }) : "Les réglages ne sont pas encore ouverts.";
      $("smMsg").textContent = refus || "";
    });
    b.append(s);
    tr.append(a, b);
    return [tr, s.value !== "rien"];
  });
  // Les boutons qui ont une action d'abord ; les autres sont rangés dans « Autres boutons ».
  $("smListe").replaceChildren(...lignes.filter(([, utile]) => utile).map(([tr]) => tr));
  const autres = lignes.filter(([, utile]) => !utile).map(([tr]) => tr);
  $("smAutres").replaceChildren(...autres);
  $("smAutresPli").classList.toggle("cache", !autres.length);
  $("smAutresTx").textContent = "Autres boutons (" + autres.length + ") : aucune action";
}

function smAppui(nom) {
  if ($("reglages").open) { // fenêtre des réglages ouverte : on montre seulement quel bouton a été pressé
    for (const tr of [...$("smListe").children, ...$("smAutres").children]) {
      tr.classList.toggle("appui", tr.dataset.bouton === nom);
      if (tr.dataset.bouton === nom && tr.parentElement.id === "smAutres") $("smAutresPli").open = true;
    }
    return;
  }
  if (!smActif || !pret) return;
  const action = smReglage()[nom] || "rien";
  if (action === "dicter") basculer();
  else if (action === "arreter") { if (arreter) basculer(); }
  else if (action === "copier") copier();
  else if (action === "champ") champSuivant();
  else if (action.startsWith("bloc:")) { const b = mesBlocs && mesBlocs.liste().find((x) => "bloc:" + x.id === action); if (b) insererBloc(b); }
}

$("smBtn").addEventListener("click", async () => {
  if (smActif) { smActif = false; smAfficher(); message("SpeechMike rendu au logiciel habituel."); return; }
  if (!sm.disponible()) { smAfficher(); return message("Ce navigateur ne peut pas lire les boutons du micro : utilisez Chrome ou Edge."); }
  try {
    if (!sm.micros().length && !(await sm.connecter())) return message("Aucun micro choisi.");
    smActif = true;
    smAfficher();
    message("SpeechMike activé : ses boutons pilotent cette page.");
  } catch (e) {
    message("Micro inaccessible : " + (e?.message || e));
  }
});
$("smDefaut").addEventListener("click", () => {
  $("smMsg").textContent = mesBlocs ? (mesBlocs.regler("speechmike", sm.PAR_DEFAUT) || "Réglages de départ remis.") : "";
  smRemplir();
});
$("reglagesBtn").addEventListener("click", () => {
  smAfficher(); smRemplir(); remplirRemplacements();
  $("effacerConfirmer").classList.add("cache"); $("effacerDonnees").classList.remove("cache");
  $("effacerMsg").textContent = "Sur tous vos postes. Une confirmation est demandée.";
  majCalResume();
  document.querySelector(".rg-nav [aria-selected=true]").focus();
  const tri = (mesBlocs && mesBlocs.reglage("tri")) || "perso";
  for (const r of document.querySelectorAll("input[name=blocTri]")) r.checked = r.value === tri;
  $("accordsOn").checked = accordsActifs();
  $("soulignerOn").checked = soulignerActif();
  $("viderOn").checked = viderApresCopie();
});
/* ---------- Effacement de mes données ---------- */

$("effacerDonnees").addEventListener("click", () => {
  $("effacerConfirmer").classList.remove("cache"); $("effacerDonnees").classList.add("cache");
  $("effacerMsg").textContent = "Tous vos blocs et réglages seront supprimés, sur tous vos postes. Ce n'est pas réversible.";
});
$("effacerConfirmer").addEventListener("click", async () => {
  $("effacerConfirmer").classList.add("cache");
  if (!mesBlocs) { $("effacerMsg").textContent = "Blocs indisponibles."; return; }
  $("effacerMsg").textContent = "Suppression…";
  try {
    await mesBlocs.effacer();
    $("effacerMsg").textContent = "Supprimé.";
    afficherBlocs();
    remplirRemplacements();
    smRemplir();
  } catch (e) {
    $("effacerMsg").textContent = "Échec : " + e.message;
  }
});

/** Accords simples du pluriel : activés sauf si l'utilisateur les a coupés dans Réglages. */
function accordsActifs() {
  return !mesBlocs || mesBlocs.reglage("accords") !== false;
}
$("accordsOn").addEventListener("change", (e) => {
  const err = mesBlocs ? mesBlocs.regler("accords", e.target.checked) : "Réglage indisponible.";
  if (err) { message(err); e.target.checked = accordsActifs(); }
});

/** Soulignement des mots sur lesquels la dictée a hésité : activé sauf si l'utilisateur l'a coupé dans Réglages. */
function soulignerActif() {
  return !mesBlocs || mesBlocs.reglage("souligner") !== false;
}
function appliquerSouligner() { $("calque").classList.toggle("cache", !soulignerActif()); }
$("soulignerOn").addEventListener("change", (e) => {
  const err = mesBlocs ? mesBlocs.regler("souligner", e.target.checked) : "Réglage indisponible.";
  if (err) { message(err); e.target.checked = soulignerActif(); }
  appliquerSouligner();
});

function viderApresCopie() { return !!mesBlocs && mesBlocs.reglage("viderApresCopie") === true; }
$("viderOn").addEventListener("change", (e) => {
  const err = mesBlocs ? mesBlocs.regler("viderApresCopie", e.target.checked) : "Réglage indisponible.";
  if (err) { message(err); e.target.checked = viderApresCopie(); }
});

$("blocTri").addEventListener("change", (e) => {
  const err = mesBlocs ? mesBlocs.regler("tri", e.target.value) : "Blocs indisponibles.";
  if (err) message(err);
  afficherBlocs();
});
sm.preparer(smAppui, smAfficher).then(smAfficher).catch(() => smAfficher());
