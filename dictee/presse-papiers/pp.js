// Diagnostic du presse-papiers. Lit ce qui est collé (formats et contenu) et propose des copies d'essai
// en plusieurs formats. Ne fait AUCUNE connexion réseau (CSP connect-src 'none') et n'enregistre rien.
"use strict";

const $ = (id) => document.getElementById(id);
const LIMITE = 6000;
let rapport = "";

function ajouterBloc(titre, contenu, classe) {
  const h = document.createElement("h2");
  h.textContent = titre;
  if (classe) h.className = classe;
  const pre = document.createElement("pre");
  pre.textContent = contenu;
  $("resultat").append(h, pre);
}

$("depot").addEventListener("paste", (e) => {
  e.preventDefault();
  const dt = e.clipboardData;
  $("resultat").replaceChildren();
  const types = [...dt.types];
  rapport = "Formats présents : " + types.join(", ") + "\n";
  ajouterBloc("Formats présents (" + types.length + ")", types.join("\n") || "(aucun)");
  for (const t of types) {
    if (t === "Files") continue;
    let v = "";
    try { v = dt.getData(t); } catch (err) { v = "(illisible : " + err.message + ")"; }
    const court = v.length > LIMITE ? v.slice(0, LIMITE) + "\n… (" + v.length + " caractères au total)" : v;
    ajouterBloc("Contenu « " + t + " » — " + v.length + " caractères", court);
    rapport += "\n===== " + t + " (" + v.length + " car.) =====\n" + court + "\n";
  }
  for (const it of dt.items) {
    if (it.kind === "file") rapport += "\nFichier : " + it.type;
  }
  $("depot").textContent = "Collé. Résultat ci-dessous.";
  $("copierRes").hidden = false;
});

$("copierRes").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(rapport); $("copieOk").textContent = "Copié."; }
  catch { $("copieOk").textContent = "Copie impossible : sélectionnez le texte à la main."; }
});

// Copies d'essai : « normal », « gras », « souligné ».
const TEXTE = "Essai normal, essai gras, essai souligné.";
const HTML = "<html><body><!--StartFragment--><span>Essai normal, </span><b>essai gras</b><span>, </span><u>essai souligné</u><span>.</span><!--EndFragment--></body></html>";
const RTF = "{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0 Arial;}}\\f0\\fs22 Essai normal, {\\b essai gras}, {\\ul essai soulign\\'e9}.\\par}";

// D : reproduit exactement la structure HTML que le logiciel de saisie produit lui-même (relevée le 09/12/2026).
const P = '<p style="margin-left:0px;margin-top:0px;margin-bottom:0px;">';
const COPIE = "<html><body>" + P + "Essai normal</p>" + P + "<b>Essai gras</b></p>" + P + "<u>Essai souligné</u></p>" + P + "Fin <b>gras</b> et <u>souligné</u> dans la ligne.</p></body></html>";
const COPIE_TXT = "Essai normal\nEssai gras\nEssai souligné\nFin gras et souligné dans la ligne.";

let essai = null;
document.addEventListener("copy", (e) => {
  if (!essai) return;
  const d = e.clipboardData;
  if (essai === "copie") { d.setData("text/plain", COPIE_TXT); d.setData("text/html", COPIE); e.preventDefault(); return; }
  d.setData("text/plain", TEXTE);
  if (essai === "html" || essai === "tous") d.setData("text/html", HTML);
  if (essai === "rtf" || essai === "tous") d.setData("text/rtf", RTF);
  e.preventDefault();
});

for (const b of document.querySelectorAll("[data-essai]")) {
  b.addEventListener("click", () => {
    essai = b.dataset.essai;
    const ok = document.execCommand("copy");
    essai = null;
    $("essaiMsg").textContent = ok
      ? "Copié (" + b.textContent + "). Collez maintenant dans votre logiciel."
      : "La copie a été refusée par le navigateur.";
  });
}

// ---------- 3. Essais de mise en forme en texte brut ----------
// Chaque essai ne contient que du texte : on vérifie seulement quels caractères s'affichent bien
// dans le logiciel de destination (écran, impression, export).
const NBSP = " ";
const ESSAIS = [
  ["Titres", [
    ["T1", "Titre souligné par traits fins", "T1 CONCLUSION\n──────────"],
    ["T2", "Titre souligné par tirets", "T2 CONCLUSION\n----------"],
    ["T3", "Titre souligné par signes égal", "T3 CONCLUSION\n=========="],
    ["T4", "Titre souligné par tirets bas", "T4 CONCLUSION\n__________"],
    ["T5", "Titre souligné par traits épais", "T5 CONCLUSION\n━━━━━━━━━━"],
    ["T6", "Titre souligné par tirets longs", "T6 CONCLUSION\n——————————"],
    ["T7", "Titre en majuscules avec deux-points", "T7 CONCLUSION :"],
    ["T8", "Titre encadré", "T8 ┌────────────┐\n   │ CONCLUSION │\n   └────────────┘"],
    ["T9", "Lettres soulignées (caractère combinant)", "T9 C̲O̲N̲C̲L̲U̲S̲I̲O̲N̲"],
    ["T10", "Faux gras (lettres mathématiques, à éviter en pratique)", "T10 𝐂𝐎𝐍𝐂𝐋𝐔𝐒𝐈𝐎𝐍"],
  ]],
  ["Puces", [
    ["P1", "Puce ronde", "P1\n• Premier élément\n• Deuxième élément"],
    ["P2", "Tiret", "P2\n- Premier élément\n- Deuxième élément"],
    ["P3", "Tiret moyen", "P3\n– Premier élément\n– Deuxième élément"],
    ["P4", "Petit carré", "P4\n▪ Premier élément\n▪ Deuxième élément"],
    ["P5", "Triangle", "P5\n► Premier élément\n► Deuxième élément"],
    ["P6", "Flèche", "P6\n→ Premier élément\n→ Deuxième élément"],
  ]],
  ["Numéros", [
    ["N1", "Chiffre et point", "N1\n1. Premier élément\n2. Deuxième élément"],
    ["N2", "Chiffre et parenthèse", "N2\n1) Premier élément\n2) Deuxième élément"],
    ["N3", "Lettres", "N3\na) Premier élément\nb) Deuxième élément"],
    ["N4", "Chiffres romains", "N4\nI. Premier élément\nII. Deuxième élément"],
  ]],
  ["Retraits", [
    ["R1", "Quatre espaces", "R1\nTexte normal\n    Ligne en retrait\n        Ligne en double retrait"],
    ["R2", "Tabulation", "R2\nTexte normal\n\tLigne en retrait\n\t\tLigne en double retrait"],
    ["R3", "Espaces insécables", "R3\nTexte normal\n" + NBSP.repeat(4) + "Ligne en retrait\n" + NBSP.repeat(8) + "Ligne en double retrait"],
    ["R4", "Puce en retrait", "R4\n• Élément principal\n    – Sous-élément\n    – Sous-élément"],
  ]],
  ["Compte rendu complet", [
    ["CR", "Exemple fictif avec titres, puces, numéros et retrait", "CR\nINDICATION\n──────────\nDouleur thoracique. Bilan.\n\nTECHNIQUE\n─────────\nScanner thoracique sans injection.\n\nRÉSULTATS\n─────────\n• Parenchyme pulmonaire : pas de nodule.\n• Plèvre : pas d'épanchement.\n    – à droite : normal\n    – à gauche : normal\n\nCONCLUSION\n──────────\n1. Examen sans anomalie.\n2. Pas de contrôle nécessaire."],
  ]],
];

function copierTexte(texte, nom) {
  const fini = (ok) => { $("brutMsg").textContent = ok ? "Copié (" + nom + "). Collez maintenant dans votre logiciel." : "La copie a été refusée par le navigateur."; };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(texte).then(() => fini(true), () => fini(copieAncienne(texte)));
  } else {
    fini(copieAncienne(texte));
  }
}
function copieAncienne(texte) {
  const zone = document.createElement("textarea");
  zone.value = texte;
  zone.setAttribute("readonly", "");
  zone.style.position = "fixed";
  zone.style.opacity = "0";
  document.body.append(zone);
  zone.select();
  const ok = document.execCommand("copy");
  zone.remove();
  return ok;
}

for (const [groupe, essais] of ESSAIS) {
  const bloc = document.createElement("div");
  bloc.className = "essai";
  const h = document.createElement("h3");
  h.textContent = groupe;
  bloc.append(h);
  for (const [code, titre, texte] of essais) {
    const pre = document.createElement("pre");
    pre.textContent = texte;
    pre.title = titre;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "Copier " + code;
    b.addEventListener("click", () => copierTexte(texte, code));
    bloc.append(pre, b);
  }
  $("essaisBruts").append(bloc);
}
