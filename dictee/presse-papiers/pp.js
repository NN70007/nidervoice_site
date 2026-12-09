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
