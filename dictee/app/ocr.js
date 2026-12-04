// Lecture de l'image d'une indication (capture collée ou déposée), entièrement dans ce navigateur.
// Trois moteurs au choix : Tesseract (texte tapé), TrOCR (écriture manuscrite) et Florence-2 (IA de lecture), tous
// sous licence Apache 2.0 ou MIT. Le texte est rendu tel que le moteur le lit, sans correction.
// Accès réseau : seulement o.php de ce site (moteurs et modèles, gardés ensuite par le navigateur).
// Ne fait PAS : aucun envoi de l'image ni du texte lu ; aucune interprétation ni reformulation.
// Données : l'image (mémoire de la page, effacée après insertion ou à la fermeture).

export const MOTEURS = {
  tesseract: { nom: "Tesseract", detail: "texte tapé", taille: "8 Mo" },
  trocr: { nom: "TrOCR", detail: "manuscrit, appris en anglais (sans accents)", taille: "68 Mo" },
  florence: { nom: "Florence-2", detail: "IA de lecture, peut deviner un mot", taille: "550 Mo" },
};
const O = new URL("../o.php", import.meta.url).href;

/** Image (fichier ou blob) → ImageData, agrandie si elle est petite (une ligne de capture fait souvent 20 px). */
export async function decoder(fichier) {
  const bmp = await createImageBitmap(fichier);
  const k = Math.min(4, Math.max(1, 48 / Math.max(1, Math.min(bmp.height, 64))));
  const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  const g = c.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return g.getImageData(0, 0, c.width, c.height);
}

/**
 * Découpe l'image en lignes de texte (profil horizontal de l'encre), pour les modèles qui lisent une ligne à la fois.
 * Fond clair ou foncé : l'encre est ce qui s'écarte de la couleur dominante.
 */
export function lignes(img) {
  const { width: w, height: h, data } = img;
  const gris = new Float32Array(w * h);
  let somme = 0;
  for (let i = 0; i < w * h; i++) { gris[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]; somme += gris[i]; }
  const fond = somme / (w * h) > 128 ? 1 : -1; // 1 : fond clair, encre foncée
  const encre = new Uint32Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((fond > 0 ? 160 - gris[y * w + x] : gris[y * w + x] - 95) > 0) encre[y]++;
  const seuil = Math.max(1, w * 0.004);
  const bandes = [];
  let debut = -1;
  for (let y = 0; y <= h; y++) {
    const pleine = y < h && encre[y] >= seuil;
    if (pleine && debut < 0) debut = y;
    if (!pleine && debut >= 0) { if (y - debut >= 6) bandes.push([debut, y]); debut = -1; }
  }
  // lignes trop proches (accents, points) réunies ; marge autour de chaque ligne
  const fusion = [];
  for (const b of bandes) {
    const d = fusion[fusion.length - 1];
    if (d && b[0] - d[1] < Math.max(4, (d[1] - d[0]) * 0.25)) d[1] = b[1]; else fusion.push([...b]);
  }
  if (!fusion.length) fusion.push([0, h]);
  return fusion.map(([a, b]) => {
    const m = Math.round((b - a) * 0.25);
    const y0 = Math.max(0, a - m), y1 = Math.min(h, b + m);
    const c = new OffscreenCanvas(w, y1 - y0);
    const g = c.getContext("2d");
    const morceau = new ImageData(new Uint8ClampedArray(data.buffer.slice(y0 * w * 4, y1 * w * 4)), w, y1 - y0);
    g.putImageData(morceau, 0, 0);
    if (fond < 0) { g.globalCompositeOperation = "difference"; g.fillStyle = "#fff"; g.fillRect(0, 0, w, y1 - y0); } // texte clair sur fond foncé : inversé
    return g.getImageData(0, 0, w, y1 - y0);
  });
}

/** Place l'image au centre d'un carré blanc : Florence-2 étire sinon les captures longues et basses. */
function carre(img) {
  const c = Math.max(img.width, img.height);
  const o = new OffscreenCanvas(c, c);
  const g = o.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c, c);
  const t = new OffscreenCanvas(img.width, img.height);
  t.getContext("2d").putImageData(img, 0, 0);
  g.drawImage(t, 0, Math.round((c - img.height) / 2));
  return g.getImageData(0, 0, c, c);
}

/* ---------- Tesseract (dans son propre worker) ---------- */

let tesseract = null;
function chargerTesseract(suivi) {
  if (!tesseract) {
    tesseract = (async () => {
      const T = await import("./ocr/tesseract.esm.min.js");
      const createWorker = T.createWorker || T.default.createWorker;
      return createWorker("fra", 1, {
        workerPath: new URL("ocr/tesseract-worker.min.js", import.meta.url).href,
        workerBlobURL: false,
        corePath: O + "?p=tesseract/tesseract-core-simd-lstm.wasm.js",
        langPath: O + "?p=tesseract",
        gzip: true,
        logger: (m) => { if (m.status && /load|init/.test(m.status)) suivi(m.status, m.progress); },
      });
    })();
    tesseract.catch(() => { tesseract = null; });
  }
  return tesseract;
}

async function lireTesseract(fichier, suivi) {
  const w = await chargerTesseract(suivi);
  await w.setParameters({ preserve_interword_spaces: "1" });
  const img = await decoder(fichier); // agrandie : Tesseract lit mal les petites captures
  const c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d").putImageData(img, 0, 0);
  const { data } = await w.recognize(await c.convertToBlob({ type: "image/png" }));
  return (data.text || "").replace(/[ \t]+$/gm, "").trim();
}

/* ---------- TrOCR et Florence-2 (worker ocr-ia.js) ---------- */

let ia = null, n = 0;
const attentes = new Map();
function workerIA(suivi) {
  if (!ia) {
    ia = new Worker(new URL("ocr-ia.js", import.meta.url), { type: "module" });
    ia.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "chargement") { suivi.get(m.moteur)?.("chargement", m.recu / m.total, m.recu, m.total); return; }
      const a = attentes.get(m.id);
      if (!a) return;
      attentes.delete(m.id);
      if (m.type === "fini") a.ok(m.texte); else a.ko(new Error(m.message));
    };
  }
  return ia;
}
const suivis = new Map();

/** Installe un moteur sans lire d'image (mise en service de la page). suivi(part, octets) : avancement de 0 à 1 et octets chargés (null : inchangé). */
export async function preparer(moteur, suivi = () => {}) {
  if (moteur === "tesseract") { await chargerTesseract((etat, p) => suivi(p || 0, 0)); suivi(1, 0); return; }
  suivis.set(moteur, (etat, p, recu) => suivi(p || 0, recu || 0));
  const w = workerIA(suivis);
  const id = ++n;
  await new Promise((ok, ko) => { attentes.set(id, { ok, ko }); w.postMessage({ id, moteur, lignes: [], preparer: true }); });
  suivi(1, null);
}

/** Lit l'image avec un moteur. suivi(etat, part) informe du chargement. Renvoie le texte lu, tel quel. */
export async function lire(moteur, fichier, suivi = () => {}) {
  if (moteur === "tesseract") return lireTesseract(fichier, suivi);
  suivis.set(moteur, suivi);
  const morceaux = moteur === "florence" ? [carre(await decoder(fichier))] : lignes(await decoder(fichier));
  const w = workerIA(suivis);
  const id = ++n;
  return new Promise((ok, ko) => {
    attentes.set(id, { ok, ko });
    w.postMessage({ id, moteur, lignes: morceaux.map((l) => ({ data: l.data.buffer, width: l.width, height: l.height })) },
      morceaux.map((l) => l.data.buffer));
  });
}
