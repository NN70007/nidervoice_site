// SpeechMike Philips (et micros compatibles) : lit les boutons du micro dans Chrome ou Edge (WebHID), avec la
// bibliothèque libre dictation_support de Google et Philips (Apache 2.0). La page n'écoute que si l'utilisateur a
// activé « Utiliser le SpeechMike ici » ; sinon le micro reste au logiciel habituel (celui de l'hôpital).
// Ne fait PAS : aucun accès réseau ; ne change aucun réglage du micro ni du logiciel de l'hôpital.
// Données : aucune (la correspondance bouton → action est rangée, chiffrée, avec les blocs).
import "./speechmike/dictation_support.js";

const DS = self.DictationSupport;

/** Boutons proposés, dans l'ordre de l'écran des réglages. */
export const BOUTONS = [
  ["RECORD", "Enregistrer"], ["STOP", "Stop"], ["PLAY", "Lecture"], ["REWIND", "Retour rapide"], ["FORWARD", "Avance rapide"],
  ["INS_OVR", "Ins/Ovr"], ["INSTR", "Instruction"], ["COMMAND", "Commande"], ["EOL_PRIO", "EOL / Prio"],
  ["F1_A", "F1"], ["F2_B", "F2"], ["F3_C", "F3"], ["F4_D", "F4"],
];
export const PAR_DEFAUT = { RECORD: "dicter", STOP: "arreter", F1_A: "copier", F2_B: "champ" };

export const disponible = () => !!(navigator.hid && DS);
let gestion = null;
const precedents = new Map(); // appareil → boutons enfoncés au dernier rapport

/** Prépare l'écoute. surAppui(nomDuBouton) à chaque appui (pas au relâchement) ; surChangement() quand un micro arrive ou part. */
export async function preparer(surAppui, surChangement) {
  if (!disponible() || gestion) return;
  gestion = new DS.DictationDeviceManager();
  gestion.addButtonEventListener((appareil, masque) => {
    const avant = precedents.get(appareil.id) || 0;
    precedents.set(appareil.id, masque);
    const nouveaux = masque & ~avant;
    for (const [nom] of BOUTONS) if (nouveaux & DS.ButtonEvent[nom]) surAppui(nom);
  });
  gestion.addDeviceConnectedEventListener(() => surChangement());
  gestion.addDeviceDisconnectedEventListener(() => surChangement());
  await gestion.init();
}

/** Ouvre la fenêtre de Chrome qui demande l'accès au micro. Renvoie le nombre de micros accessibles ensuite. */
export async function connecter() {
  if (!gestion) throw new Error("Ce navigateur ne peut pas lire les boutons du micro : utilisez Chrome ou Edge.");
  await gestion.requestDevice();
  return gestion.getDevices().length;
}

/** Noms des micros accessibles (ex. « SpeechMike SMP 4000 »). */
export function micros() {
  if (!gestion) return [];
  return gestion.getDevices().map((d) => {
    const t = DS.DeviceType[d.getDeviceType()] || "micro";
    return t.replace(/^SPEECHMIKE_/, "SpeechMike ").replace(/^SPEECHONE_/, "SpeechOne ").replace(/^POWERMIC_/, "PowerMic ")
      .replace(/^FOOT_CONTROL_/, "Pédale ").replace(/_/g, " ");
  });
}
