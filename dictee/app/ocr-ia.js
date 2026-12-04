// Lecture d'image par IA (TrOCR manuscrit, Florence-2), dans un « worker » du navigateur pour ne pas figer la page.
// Lit ligne par ligne les images que lui envoie ocr.js et renvoie le texte tel que le modèle le lit.
// Accès réseau : seulement o.php de ce site (modèles et moteur onnxruntime) ; aucun site extérieur (règle CSP de la
// page, et transformers.js est réglé pour ne jamais aller sur Internet).
// Ne fait PAS : aucun envoi de l'image ni du texte ; aucune correction, reformulation ni interprétation du texte lu.
// Données : les images des lignes, en mémoire du worker le temps de la lecture.
// transformers.js est servi par o.php (comme les modèles), hors du dépôt : son code compacté déclenche une fausse
// alerte de « clé secrète » sur GitHub (noms de modèles « mistral… »).
import { env, pipeline, RawImage, Florence2ForConditionalGeneration, AutoProcessor, AutoTokenizer } from "../o.php?p=lib/transformers.min.js";

const O = new URL("../o.php", import.meta.url).href;
const VIRTUEL = "/nv-ocr/";
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = VIRTUEL + "models/";
const fetchNatif = globalThis.fetch.bind(globalThis);
env.fetch = (url, options) => {
  const u = String(url instanceof Request ? url.url : url);
  const i = u.indexOf(VIRTUEL);
  return fetchNatif(i >= 0 ? O + "?p=" + encodeURIComponent(u.slice(i + VIRTUEL.length)).replace(/%2F/g, "/") : u, options);
};
env.backends.onnx.wasm.wasmPaths = {
  mjs: O + "?p=ort/ort-wasm-simd-threaded.asyncify.mjs",
  wasm: O + "?p=ort/ort-wasm-simd-threaded.asyncify.wasm",
};
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)) : 1;

const MODELES = {
  trocr: "Xenova/trocr-small-handwritten",
  florence: "onnx-community/Florence-2-base-ft",
};
const charges = {};

function progres(moteur) {
  const vus = {};
  return (p) => {
    if (p.status !== "progress" || !p.total) return;
    vus[p.file] = [p.loaded, p.total];
    const [a, b] = Object.values(vus).reduce(([x, y], [l, t]) => [x + l, y + t], [0, 0]);
    postMessage({ type: "chargement", moteur, recu: a, total: b });
  };
}

async function charger(moteur) {
  if (charges[moteur]) return charges[moteur];
  const id = MODELES[moteur];
  charges[moteur] = (async () => {
    if (moteur === "trocr") {
      const lire = await pipeline("image-to-text", id, { dtype: "q8", device: "wasm", progress_callback: progres(moteur) });
      return async (image) => ((await lire(image, { max_new_tokens: 96 }))[0]?.generated_text || "").trim();
    }
    // analyse de l'image en pleine précision : la version allégée lit beaucoup moins bien (essai du 04/12)
    const opts = { dtype: { vision_encoder: "fp32", embed_tokens: "q8", encoder_model: "q8", decoder_model_merged: "q8" }, device: "wasm", progress_callback: progres(moteur) };
    const [modele, processeur, decoupeur] = await Promise.all([
      Florence2ForConditionalGeneration.from_pretrained(id, opts),
      AutoProcessor.from_pretrained(id, opts),
      AutoTokenizer.from_pretrained(id, opts),
    ]);
    const tache = "<OCR_WITH_REGION>"; // une étiquette par ligne lue : garde les retours à la ligne
    return async (image) => {
      const texte = decoupeur(processeur.construct_prompts(tache));
      const vision = await processeur(image);
      const sortie = await modele.generate({ ...texte, ...vision, max_new_tokens: 256 });
      const brut = decoupeur.batch_decode(sortie, { skip_special_tokens: false })[0];
      const r = processeur.post_process_generation(brut, tache, image.size);
      return (r[tache]?.labels || []).map((l) => l.replace(/<\/?s>|<pad>/g, "").trim()).filter(Boolean).join("\n");
    };
  })();
  try { return await charges[moteur]; } catch (e) { delete charges[moteur]; throw e; }
}

onmessage = async (ev) => {
  const { id, moteur, lignes, preparer } = ev.data;
  try {
    const lire = await charger(moteur);
    if (preparer) { postMessage({ type: "fini", id, texte: "" }); return; }
    const textes = [];
    for (const l of lignes) {
      textes.push(await lire(new RawImage(new Uint8ClampedArray(l.data), l.width, l.height, 4)));
    }
    postMessage({ type: "fini", id, texte: textes.filter(Boolean).join("\n") });
  } catch (e) {
    postMessage({ type: "erreur", id, message: e?.message || String(e) });
  }
};
