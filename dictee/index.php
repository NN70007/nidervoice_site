<?php
/**
 * Dictée NiderVoice en ligne : connexion par code e-mail, puis page de dictée.
 * La reconnaissance se fait entièrement dans le navigateur ; le serveur ne reçoit ni son ni texte.
 * Ne fait PAS : aucun enregistrement du texte, aucun traceur, aucune ressource venant d'un autre site.
 */
declare(strict_types=1);
const NV_APP = 'dictee';
require_once __DIR__ . '/lib/base.php';
require_once __DIR__ . '/../depot/cle.php'; // clé PUBLIQUE de CHX, pour chiffrer la fiche de retour

if (!nv_https() && !nv_dev()) {
    header('Location: https://' . ($_SERVER['HTTP_HOST'] ?? 'nidervoice.com') . '/dictee/', true, 301);
    exit;
}
$nonce = base64_encode(random_bytes(12));
header('Content-Type: text/html; charset=utf-8');

$flash = '';
$step = 'email';
$pending = '';
$s = null;
try {
    [$s, $flash, $step, $pending] = nv_login_flow();
    if (!$s && $flash === '' && isset($_GET['inactif'])) {
        $flash = 'Vous avez été déconnecté après 60 minutes sans activité. La feuille a été effacée.';
    }
} catch (Throwable $e) {
    error_log('Dictée NiderVoice : ' . $e->getMessage());
    $flash = 'Erreur du serveur. Réessayez dans un instant.';
}

$commun = "style-src 'nonce-$nonce'; img-src 'self' data: blob:; font-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
if ($s) {
    nv_headers("default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' blob: data:; media-src 'self' blob:; $commun");
} else {
    nv_headers("default-src 'none'; $commun");
}
$v = static fn(string $f): int => (int) (@filemtime(__DIR__ . '/app/' . $f) ?: 0);
$icone = static fn(string $d): string => '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' . $d . '</svg>';
?><!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Dictée — NiderVoice</title>
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<style nonce="<?= h($nonce) ?>">
@font-face{font-family:Inter;font-weight:400;font-display:swap;src:url(/assets/fonts/inter-latin-400-normal.woff2) format('woff2')}
@font-face{font-family:Inter;font-weight:500;font-display:swap;src:url(/assets/fonts/inter-latin-500-normal.woff2) format('woff2')}
@font-face{font-family:Inter;font-weight:600;font-display:swap;src:url(/assets/fonts/inter-latin-600-normal.woff2) format('woff2')}
@font-face{font-family:Display;font-weight:300;font-display:swap;src:url(/assets/fonts/source-serif-4-latin-300-normal.woff2) format('woff2')}
/* Jour : papier clair, encre bleu nuit du logo. Nuit : très sombre, sans couleur vive (le moins de lumière possible). */
:root{--fond:#EEF1F5;--feuille:#FFFFFF;--barre:#FFFFFF;--encre:#17202B;--doux:#5A6777;--pale:#8995A4;--trait:#D9DFE7;--accent:#0C447C;--accent-tx:#FFFFFF;--accent-bord:#0C447C;--rec-tx:#FFFFFF;--toast:#17202B;--toast-tx:#EEF1F5;--vu-v:#2A8A5C;--vu-j:#C9A227;--vu-r:#C2362F;--lien:#1F5FA3;--rec:#C2362F;--ok:#2A8A5C;--alerte:#B26B00;--ombre:0 1px 2px rgba(23,32,43,.06),0 8px 24px rgba(23,32,43,.06);--ombre-fen:0 1px 2px rgba(23,32,43,.08),0 12px 28px rgba(23,32,43,.14),0 36px 90px rgba(23,32,43,.20);--t-titre:18px;--t-section:15px;--t-texte:14px;--t-aide:13px;color-scheme:light}
:root[data-theme=dark]{--fond:#07090E;--feuille:#0E141E;--barre:#0E141E;--encre:#BAC4D0;--doux:#8995A4;--pale:#6B7787;--trait:rgba(255,255,255,.08);--accent:#142033;--accent-tx:#AFC0D4;--accent-bord:rgba(90,140,200,.30);--lien:#8CB4DA;--rec:#6E2C29;--rec-tx:#E3C0BC;--ok:#4F8F6B;--alerte:#B98450;--toast:#1A2638;--toast-tx:#C9D3DE;--vu-v:#4F8F6B;--vu-j:#A8963E;--vu-r:#A8443E;--ombre:0 1px 0 rgba(255,255,255,.05) inset,0 2px 6px rgba(0,0,0,.45),0 22px 50px rgba(0,0,0,.6);--ombre-fen:0 1px 0 rgba(255,255,255,.05) inset,0 2px 6px rgba(0,0,0,.5),0 28px 70px rgba(0,0,0,.7);color-scheme:dark}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--fond:#07090E;--feuille:#0E141E;--barre:#0E141E;--encre:#BAC4D0;--doux:#8995A4;--pale:#6B7787;--trait:rgba(255,255,255,.08);--accent:#142033;--accent-tx:#AFC0D4;--accent-bord:rgba(90,140,200,.30);--lien:#8CB4DA;--rec:#6E2C29;--rec-tx:#E3C0BC;--ok:#4F8F6B;--alerte:#B98450;--toast:#1A2638;--toast-tx:#C9D3DE;--vu-v:#4F8F6B;--vu-j:#A8963E;--vu-r:#A8443E;--ombre:0 1px 0 rgba(255,255,255,.05) inset,0 2px 6px rgba(0,0,0,.45),0 22px 50px rgba(0,0,0,.6);--ombre-fen:0 1px 0 rgba(255,255,255,.05) inset,0 2px 6px rgba(0,0,0,.5),0 28px 70px rgba(0,0,0,.7);color-scheme:dark}}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;display:flex;flex-direction:column;min-height:100vh;font:16px/1.55 Inter,system-ui,"Segoe UI",sans-serif;color:var(--encre);background:var(--fond);-webkit-font-smoothing:antialiased}
a{color:var(--lien);text-underline-offset:3px}
button,input{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--lien);outline-offset:2px;border-radius:6px}
.cache{display:none!important}
.lecteur{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* En-tête */
.entete{display:flex;align-items:center;gap:14px;padding:14px clamp(16px,3vw,32px)}
.marque{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--encre)}
.marque img{height:24px;width:auto;display:block}
.logo-nuit{display:none!important}
:root[data-theme=dark] .logo-jour{display:none!important}:root[data-theme=dark] .logo-nuit{display:block!important}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .logo-jour{display:none!important}:root:not([data-theme=light]) .logo-nuit{display:block!important}}
.marque span{font-family:Display,Georgia,serif;font-weight:300;font-size:22px;letter-spacing:-.01em;padding-left:12px;border-left:1px solid var(--trait);line-height:1}
.outils{margin-left:auto;display:flex;align-items:center;gap:4px}
.icone{display:inline-grid;place-items:center;width:38px;height:38px;border-radius:10px;border:0;background:transparent;color:var(--doux);cursor:pointer}
.icone:hover{background:var(--feuille);color:var(--encre)}
.icone[aria-pressed=true] .lune,.icone[aria-pressed=false] .soleil{display:none}

/* Zone de travail */
main{flex:1;width:100%;max-width:80rem;margin:0 auto;padding:0 clamp(12px,3vw,24px) 24px}
.flash{background:var(--feuille);border:1px solid var(--trait);border-left:3px solid var(--accent);border-radius:10px;padding:12px 16px;margin:8px 0 16px}
.flash.erreur{border-left-color:var(--rec)}
.carte{max-width:28rem;margin:8vh auto 0;background:var(--feuille);border:1px solid var(--trait);border-radius:16px;padding:28px;box-shadow:var(--ombre)}
.carte h1{font-family:Display,Georgia,serif;font-weight:300;font-size:28px;line-height:1.15;margin:0 0 6px;letter-spacing:-.015em}
.carte p{margin:0 0 18px;color:var(--doux);font-size:15px}
label{display:block;font-weight:500;font-size:var(--t-texte);margin:0 0 6px}
input[type=email],input[type=text],input[type=password]{width:100%;padding:11px 13px;border:1px solid var(--trait);border-radius:10px;background:var(--fond);font-size:16px}
input:focus{border-color:var(--lien);outline:none}
.bouton{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 18px;border-radius:10px;border:1px solid var(--accent-bord);background:var(--accent);color:var(--accent-tx);font-weight:500;cursor:pointer;white-space:nowrap}
.bouton.leger{background:transparent;color:var(--encre);border-color:var(--trait)}
.bouton.leger:hover{border-color:var(--pale)}
.bouton:disabled{opacity:.5;cursor:default}
.carte .bouton{width:100%;margin-top:16px}
#loadBox{margin-top:22px;text-align:left}
#unlock{transition:max-width .35s ease}
#unlock.ms-large{max-width:min(62rem,calc(100vw - 32px))}
#unlock.ms-large>h1,#unlock.ms-large>p,#unlock.ms-large>label,#unlock.ms-large>input,#unlock.ms-large>button{display:none}
#unlock.ms-large #loadBox{margin-top:0}
.ms-tete{display:flex;justify-content:space-between;align-items:baseline;font-size:var(--t-titre);font-weight:500}
#loadPct{font-size:var(--t-texte);color:var(--doux);font-variant-numeric:tabular-nums;font-weight:400;white-space:nowrap;margin-left:12px}
#loadBox .ms-intro{font-size:var(--t-aide);color:var(--doux);margin:4px 0 0;line-height:1.55}
.ms-piste{height:6px;border-radius:3px;background:var(--trait);margin-top:18px;overflow:hidden}
.ms-barre{height:100%;width:0;border-radius:3px;background:var(--lien);transition:width .3s linear}
.ms-barre.ok{background:var(--ok)}
.ms-barre{position:relative;overflow:hidden}
.ms-barre:not(.ok)::after,.ms-etapes li.en-cours::before{content:"";position:absolute;top:0;bottom:0;width:90px;left:-90px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:ms-reflet 1.6s ease-in-out infinite}
@keyframes ms-reflet{to{left:100%}}
.ms-etapes li{position:relative;clip-path:inset(0)}
.ms-etapes li.en-cours::before{top:-2px;bottom:auto;height:2px}
.ms-etapes li.en-cours .ms-ic::before{content:"";position:absolute;inset:-1.5px;border-radius:50%;border:1.5px solid transparent;border-top-color:var(--lien);animation:ms-tour 1s linear infinite}
.ms-etapes li.en-cours .ms-ic{border-color:color-mix(in srgb,var(--lien) 35%,transparent)}
.ms-vol{display:none;align-items:center;gap:6px;font-size:var(--t-aide);color:var(--lien);margin-top:6px;font-variant-numeric:tabular-nums}
.ms-etapes li.en-cours .ms-vol:has(#loadVol:not(:empty)){display:flex}
.ms-point{width:6px;height:6px;border-radius:50%;background:var(--lien);animation:ms-pouls 1.2s ease-in-out infinite}
@keyframes ms-pouls{50%{opacity:.25}}
@keyframes ms-tour{to{transform:rotate(360deg)}}
.ms-etapes{list-style:none;margin:22px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}
.ms-etapes li{border-top:2px solid var(--trait);padding-top:12px;transition:border-color .3s}
.ms-etapes li.en-cours{border-top-color:var(--lien)}.ms-etapes li.fait{border-top-color:var(--ok)}
.ms-nom{display:flex;align-items:center;gap:8px;font-size:var(--t-texte);font-weight:500;color:var(--pale)}
.ms-etapes li.en-cours .ms-nom,.ms-etapes li.fait .ms-nom{color:var(--encre)}
.ms-ic{width:20px;height:20px;flex:none;border-radius:50%;border:1.5px solid var(--trait);font-size:11px;line-height:1;display:flex;align-items:center;justify-content:center;color:var(--pale);position:relative}
.ms-etapes li.en-cours .ms-ic{border-color:var(--lien);color:var(--lien)}
.ms-etapes li.fait .ms-ic{border-color:var(--ok);background:var(--ok);color:transparent}
.ms-etapes li.fait .ms-ic::after{content:"";position:absolute;left:6px;top:2.5px;width:4px;height:8px;border:solid var(--feuille);border-width:0 2px 2px 0;transform:rotate(45deg)}
.ms-dt{display:block;font-size:var(--t-aide);line-height:1.5;color:var(--pale);margin-top:6px}
.ms-etapes li.en-cours .ms-dt,.ms-etapes li.fait .ms-dt{color:var(--doux)}
.ms-pied{display:flex;gap:24px;margin-top:22px;padding-top:16px;border-top:1px solid var(--trait)}
#loadBox .ms-pourquoi{flex:1.6;margin:0;font-size:var(--t-aide);line-height:1.6;color:var(--doux)}
.ms-pourquoi b{display:block;font-weight:500;color:var(--encre);margin-bottom:2px}
#loadBox .ms-tech{flex:1;margin:0;font-size:var(--t-aide);line-height:1.55;color:var(--pale)}
@media (max-width:720px){.ms-etapes{grid-template-columns:1fr;gap:12px}.ms-pied{flex-direction:column;gap:10px}}
@media (prefers-reduced-motion:reduce){.ms-barre,#unlock{transition:none}.ms-barre::after,.ms-etapes li.en-cours::before,.ms-etapes li.en-cours .ms-ic::before,.ms-point{animation:none;display:none}}
.note{font-size:var(--t-aide);color:var(--doux);margin-top:14px}

/* Barre de dictée */
.barre{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px;margin-bottom:10px;background:var(--barre);border:1px solid var(--trait);border-radius:14px;box-shadow:var(--ombre)}
#rec{min-width:9.5rem;padding:11px 20px;border-radius:999px}
#rec .point{width:10px;height:10px;border-radius:50%;background:currentColor}
#rec.on{background:var(--rec);border-color:var(--rec);color:var(--rec-tx)}
#rec.on .point{border-radius:2px}
.etat{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
#state{display:inline-flex;align-items:center;gap:7px;min-width:0;max-width:100%;padding:4px 12px;border-radius:999px;background:var(--fond);font-size:var(--t-texte);color:var(--doux);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#state::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--pale)}
#rec.on+.etat #state{color:var(--encre);background:color-mix(in srgb,var(--vu-r) 14%,transparent)}#rec.on+.etat #state::before{background:var(--vu-r)}
.niveau{display:flex;align-items:center;gap:3px;height:20px;flex:none}
.niveau i{display:block;width:7px;height:14px;border-radius:2px;background:var(--trait)}
.niveau i.allume.v{background:var(--vu-v)}.niveau i.allume.j{background:var(--vu-j)}.niveau i.allume.r{background:var(--vu-r)}
.actions{display:flex;align-items:center;gap:8px}
.mef{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
.mef .bouton{padding:5px 11px;font-weight:400}
.actions-sep{width:1px;height:24px;background:var(--trait);margin:0 4px}
.bouton.clair{background:color-mix(in srgb,var(--lien) 13%,transparent);border-color:transparent;color:var(--lien)}
.bouton.clair:hover{background:color-mix(in srgb,var(--lien) 20%,transparent)}
.bouton.discret{background:transparent;border-color:transparent;color:var(--doux);font-weight:400}
.bouton.discret:hover{color:var(--encre);border-color:var(--trait)}
#aideBtn svg,#reglagesBtn svg{width:16px;height:16px}
kbd{font:500 var(--t-aide) Inter,sans-serif;padding:1px 5px;border-radius:5px;border:1px solid var(--trait);color:var(--pale)}
.bouton kbd{border-color:currentColor;color:inherit;opacity:.65}

/* Feuille */
.zone{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.feuille-cadre{position:relative;flex:999 1 34rem;min-width:0;display:flex}
#calque{position:absolute;pointer-events:none;overflow:hidden;color:transparent;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal}
#fantome{position:absolute;pointer-events:none;overflow:hidden;color:transparent;white-space:pre-wrap;overflow-wrap:break-word;word-break:normal}
#fantome .reel{color:var(--encre-feuille,var(--encre))}
#fantome .provisoire{color:var(--lien);opacity:.85}
.provisoire-actif #text{color:transparent;caret-color:transparent}
.provisoire-actif #text::placeholder{color:transparent}
.provisoire-actif #calque{visibility:hidden}
#fantome .provisoire i{display:inline-block;width:1px;height:1.05em;margin-left:1px;vertical-align:-.15em;background:var(--lien);animation:nv-cligne 1s steps(1) infinite}
@keyframes nv-cligne{50%{opacity:0}}
#fantome mark.insere{color:transparent;background:color-mix(in srgb,var(--lien) 22%,transparent);border-radius:3px;transition:background 1.4s ease}
#fantome mark.insere.pali{background:transparent}
@media (prefers-reduced-motion:reduce){#fantome .provisoire i{animation:none}#fantome mark.insere{transition:none}}
.prop-corr{position:absolute;z-index:7;display:flex;align-items:center;gap:10px;padding:8px 10px 8px 12px;border-radius:10px;background:var(--toast);color:var(--toast-tx);border:1px solid var(--trait);box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:13px;white-space:nowrap;transform:translate(-50%,-100%)}
.prop-corr b{font-weight:600}
.prop-corr::after{content:"";position:absolute;left:50%;top:100%;margin-left:-6px;border:6px solid transparent;border-top-color:var(--toast)}
.prop-corr .bouton{margin:0;padding:4px 10px;min-height:0}
.prop-corr .bouton.leger{color:var(--toast-tx);border-color:transparent}
.prop-corr.dessous{transform:translate(-50%,0)}
.prop-corr.dessous::after{top:auto;bottom:100%;border-top-color:transparent;border-bottom-color:var(--toast)}
.bulle-doute{position:absolute;z-index:6;width:250px;padding:9px 12px;border-radius:10px;background:var(--toast);color:var(--toast-tx);border:1px solid var(--trait);box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:var(--t-aide);line-height:1.5;pointer-events:none;transform:translate(-50%,-100%)}
.bulle-doute b{display:block;font-weight:500;color:var(--alerte);margin-bottom:2px}
.bulle-doute::after{content:"";position:absolute;left:50%;top:100%;margin-left:-6px;border:6px solid transparent;border-top-color:var(--toast)}
#calque mark{background:none;color:transparent;text-decoration:underline wavy var(--alerte);text-decoration-thickness:1.5px;text-underline-offset:5px}
#text{display:block;flex:1;min-width:0;width:100%;white-space:pre-wrap;overflow-wrap:break-word;--encre-texte:var(--encre-feuille,var(--encre));min-height:max(20rem,calc(100vh - 17rem));padding:clamp(20px,4vw,44px) clamp(20px,5vw,56px);border:1px solid var(--trait);border-radius:14px;background:var(--feuille);color:var(--encre-texte);font:400 var(--taille,18px)/1.7 Inter,system-ui,sans-serif;resize:vertical;box-shadow:var(--ombre)}
#text:focus{outline:none;border-color:var(--pale)}
#text::placeholder{color:var(--pale)}
#errBox{margin-top:12px}

/* Blocs de texte */
#blocs{flex:1 1 16rem;max-width:22rem;min-width:0;position:sticky;top:84px;max-height:calc(100vh - 100px);overflow:auto;display:flex;flex-direction:column;gap:8px}
.blocs-tete{display:flex;align-items:center;justify-content:space-between;gap:8px}
.blocs-tete h2,.titre-panneau h2{margin:0;font-family:Inter,system-ui,sans-serif;font-weight:500;font-size:var(--t-section)}
.blocs-tete{margin-top:4px}
.titre-panneau{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.titre-panneau small{font-size:var(--t-aide);color:var(--pale)}
.ocr-moteur{font-size:var(--t-aide);color:var(--doux);white-space:nowrap}.ocr-moteur span{color:var(--encre)}.ocr-moteur .lien{font-size:var(--t-aide)}
.lum{display:flex;align-items:center;gap:6px;margin-right:8px;font-size:var(--t-aide);color:var(--doux)}.lum svg{width:16px;height:16px}.lum-tx{display:none}
.lum input{width:84px;accent-color:var(--lien)}.lum output{width:3.6em;white-space:nowrap;font-variant-numeric:tabular-nums}
.marque img,.pied img{filter:brightness(var(--lum-logo,1))}
.bouton.petit{padding:6px 12px;font-size:14px}
.onglets{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:4px;padding:4px;border-radius:12px;background:var(--feuille);border:1px solid var(--trait)}
.onglets button{height:30px;padding:0 4px;border:0;border-radius:9px;background:transparent;color:var(--doux);font-weight:500;font-size:var(--t-aide);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.onglets button[aria-pressed=true]{background:var(--fond);color:var(--encre);box-shadow:inset 0 0 0 1px var(--accent-bord)}
.onglets span{font-weight:400;opacity:.8;font-size:var(--t-aide)}
#blocCherche{width:100%;padding:6px 10px;border:1px solid var(--trait);border-radius:10px;background:var(--feuille);font-size:14px}
.blocliste{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;min-height:0}
.blocliste li{position:relative;display:flex}
.bloc{flex:1;min-width:0;height:32px;text-align:left;display:flex;align-items:center;padding:5px 8px;border-radius:7px;border:1px solid var(--trait);background:var(--feuille);cursor:pointer;white-space:nowrap;overflow:hidden}
.bloc:hover,.bloc:focus-visible{border-color:var(--accent-bord)}
.bloc b{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:var(--t-texte);font-weight:400}
.blocliste.deplacable li{cursor:grab}.blocliste li.glisse{opacity:.4}.blocliste li.cible .bloc{border-color:var(--lien)}
.blocliste .modif{position:absolute;right:2px;top:3px;width:24px;height:24px;opacity:0;background:var(--feuille)}
.blocliste li:hover .modif,.blocliste .modif:focus-visible{opacity:1}

#blocEtat{margin:0;font-size:var(--t-aide)}#blocEtat.erreur{color:var(--alerte)}
#blocForm{display:grid;gap:12px}
#blocForm fieldset{border:0;padding:0;margin:0;display:flex;gap:18px}
#blocForm fieldset label{display:flex;align-items:center;gap:6px;font-weight:400;margin:0}
#blocTexte{width:100%;min-height:12rem;padding:11px 13px;border:1px solid var(--trait);border-radius:10px;background:var(--fond);color:var(--encre);font:var(--t-texte)/1.5 Inter,system-ui,sans-serif;resize:vertical}
#blocMsg{margin:0}
.ocr{display:flex;flex-direction:column;gap:6px;padding-bottom:10px;border-bottom:1px solid var(--trait)}
.depot{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:6px 10px;border:1px dashed var(--accent-bord);border-radius:12px;background:var(--feuille);cursor:pointer}
.depot b{font-size:var(--t-texte);font-weight:400}.depot span{font-size:var(--t-aide);color:var(--doux)}
.depot.survol{border-style:solid;background:var(--fond)}
.ocr-choix{display:flex;flex-direction:column;gap:2px;font-size:13px}
.ocr-choix label{display:flex;align-items:center;gap:8px;font-weight:400;margin:0;color:var(--doux);cursor:pointer}
.ocr-choix label b{font-weight:600;color:var(--encre);white-space:nowrap}
.ocr-choix input{accent-color:var(--accent-bord)}
.ocr-apercu{position:relative}.ocr-apercu img{display:block;max-width:100%;max-height:7rem;border-radius:8px;border:1px solid var(--trait)}
:root[data-theme=dark] .ocr-apercu img{filter:brightness(.5)}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .ocr-apercu img{filter:brightness(.5)}}
.ocr-apercu button{position:absolute;top:4px;right:4px;background:var(--feuille)}
.ocr-resultats{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.ocr-resultats li{border:1px solid var(--trait);border-radius:10px;padding:8px 10px;background:var(--feuille);font-size:13px}
.ocr-resultats .tete{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--doux)}
.ocr-resultats pre{margin:6px 0;white-space:pre-wrap;font:14px/1.45 Inter,system-ui,sans-serif;color:var(--encre)}
@media (max-width:900px){#blocs{max-width:none;position:static;max-height:none}}

/* Fenêtres */
.interrupteur{display:flex;align-items:center;gap:8px;font-weight:400}
.tri{border:0;padding:0;margin:0;display:flex;gap:18px;flex-wrap:wrap}.tri label{display:flex;align-items:center;gap:6px;font-weight:400;margin:0}
.mode{margin:0 0 8px;padding-left:1.3em;display:grid;gap:10px;font-size:var(--t-texte);line-height:1.5}.mode b{font-weight:600}
dialog{font-size:var(--t-texte);line-height:1.5;width:min(34rem,calc(100vw - 32px));max-height:calc(100vh - 48px);padding:0;border:1px solid var(--trait);border-radius:16px;background:var(--feuille);color:var(--encre);box-shadow:var(--ombre-fen,0 20px 60px rgba(0,0,0,.25))}
dialog.inactif{width:min(26rem,calc(100vw - 32px))}
dialog.inactif h2{margin:0 0 8px;font-size:var(--t-titre);font-weight:500}
dialog.inactif p{font-size:var(--t-texte);color:var(--doux);margin:0 0 16px}
#inactifReste{font-variant-numeric:tabular-nums;color:var(--encre)}
dialog.large{width:min(46rem,calc(100vw - 32px))}
dialog::backdrop{background:rgba(5,8,13,.36);-webkit-backdrop-filter:blur(8px) saturate(.85);backdrop-filter:blur(8px) saturate(.85)}
.fen-tete{display:flex;align-items:center;justify-content:space-between;padding:18px 22px 6px}
dialog input[type=text],dialog input[type=password],dialog input[type=search],dialog select{font-size:var(--t-texte)}
@media (max-width:640px){dialog input[type=text],dialog input[type=password],dialog input[type=search]{font-size:16px}}
.fen-titre{display:flex;align-items:center;gap:10px;min-width:0}
.retour{display:inline-flex;align-items:center;gap:2px;padding:5px 10px 5px 4px;border:1px solid var(--trait);border-radius:999px;background:transparent;color:var(--doux);font:400 var(--t-aide) Inter,system-ui,sans-serif;cursor:pointer}
.retour:hover{color:var(--lien);border-color:var(--lien)}
.retour svg{width:18px;height:18px}
.fen-tete h2{margin:0;font-family:Inter,system-ui,sans-serif;font-weight:500;font-size:var(--t-titre)}
.fen-corps{padding:6px 22px 22px}
.fen-corps h3{font-size:var(--t-section);font-weight:500;margin:18px 0 8px}
.fen-corps p{margin:0 0 10px;font-size:var(--t-texte);color:var(--doux)}
dialog .note{font-size:var(--t-aide)}
/* Réglages : navigation à gauche, une section à la fois, lignes uniformes (libellé et aide à gauche, contrôle à droite). */
dialog.rg{width:min(50rem,calc(100vw - 32px));height:min(36rem,calc(100vh - 48px))}
dialog.rg[open]{display:flex;flex-direction:column}
.rg-tete{padding:16px 22px 14px;border-bottom:1px solid var(--trait)}
.rg-compte{margin:2px 0 0;font-size:var(--t-aide);color:var(--doux)}
.rg-cadre{flex:1;min-height:0;display:grid;grid-template-columns:12rem minmax(0,1fr)}
.rg-nav{display:flex;flex-direction:column;gap:2px;padding:12px 10px;border-right:1px solid var(--trait)}
.rg-nav button{display:flex;align-items:center;gap:10px;padding:9px 12px;border:0;border-radius:10px;background:none;color:var(--doux);font:400 var(--t-texte) Inter,system-ui,sans-serif;text-align:left;cursor:pointer}
.rg-nav button:hover{background:var(--fond);color:var(--encre)}
.rg-nav button[aria-selected=true]{background:color-mix(in srgb,var(--lien) 14%,transparent);color:var(--lien);font-weight:500}
.rg-nav button:focus-visible{outline:2px solid var(--lien);outline-offset:-2px}
.rg-volets{overflow:auto;padding:16px 24px 20px}
.rg-volets h3{font-size:var(--t-section);font-weight:500;margin:0 0 6px;color:var(--encre)}
.rg-l{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%;min-height:52px;margin:0;padding:10px 0;border:0;border-top:1px solid var(--trait);font-weight:400}
button.rg-l{background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;border-radius:0}
button.rg-l:hover .rg-act,button.rg-l:focus-visible .rg-act{color:var(--lien)}
button.rg-l:focus-visible{outline:2px solid var(--lien);outline-offset:2px}
.rg-tx{display:flex;flex-direction:column;gap:3px;min-width:0}
.rg-nom{font-size:var(--t-texte);color:var(--encre)}
.rg-aide,.rg-note{font-size:var(--t-aide);color:var(--doux);line-height:1.45}
.rg-note{margin:10px 0}
.rg-act{display:flex;align-items:center;gap:6px;flex:none;font-size:var(--t-texte);color:var(--doux);white-space:nowrap}
.rg-chev{font-size:20px;line-height:1}
.rg-taille{display:flex;align-items:center;gap:8px;flex:none}.rg-taille output{min-width:3.6em;text-align:center;font-size:var(--t-texte)}
.rg-taille .bouton{min-width:44px}
.rg-apercu{margin:0 0 12px;padding:10px 14px;border-radius:10px;background:var(--fond);color:var(--encre);line-height:1.6;overflow-wrap:break-word}
.rg-bascule{appearance:none;-webkit-appearance:none;flex:none;width:40px;height:24px;margin:0;border-radius:12px;background:var(--pale);position:relative;cursor:pointer;transition:background .15s}
.rg-bascule::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
.rg-bascule:checked{background:var(--lien)}.rg-bascule:checked::after{transform:translateX(16px)}
.rg-bascule:focus-visible{outline:2px solid var(--lien);outline-offset:2px}
.rg-seg{display:flex;flex:none;gap:2px;margin:0;padding:2px;border:1px solid var(--trait);border-radius:10px}
.rg-seg label{margin:0;font-weight:400;cursor:pointer}
.rg-seg input{position:absolute;opacity:0;pointer-events:none}
.rg-seg span{display:block;padding:6px 12px;border-radius:8px;font-size:var(--t-aide);color:var(--doux)}
.rg-seg input:checked+span{background:var(--lien);color:var(--feuille)}
.rg-seg input:focus-visible+span{outline:2px solid var(--lien);outline-offset:1px}
.rg-etat{flex:none;max-width:16rem;text-align:right;font-size:var(--t-aide);color:var(--doux)}
.rg .sm-table{width:100%;margin:4px 0 8px;border-collapse:collapse}.rg .sm-table td{padding:7px 0;border-top:1px solid var(--trait);font-size:var(--t-texte)}.rg .sm-table td:last-child{text-align:right}
.rg .sm-table select{font-size:var(--t-texte)}
.rg-plie{border-top:1px solid var(--trait)}
.rg-plie summary{padding:14px 0;font-size:var(--t-texte);font-weight:400;color:var(--encre)}
.rg-plie form{margin:0 0 14px}
.rg-plie .sm-table{margin-top:0}
.rg-pied-volet{display:flex;align-items:center;gap:12px;margin-top:10px;font-size:var(--t-aide)}
.rg-danger{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:20px;padding:12px 14px;border:1px solid color-mix(in srgb,var(--vu-r) 45%,transparent);border-radius:12px}
.rg-danger-bt{display:flex;gap:8px;flex:none}
.bouton.danger{color:var(--vu-r);border-color:color-mix(in srgb,var(--vu-r) 45%,transparent)}
.bouton.danger.plein{background:var(--vu-r);border-color:var(--vu-r);color:#fff}
.rg-pied{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 22px;border-top:1px solid var(--trait)}
.rg-pied .rg-note{margin:0}
@media (max-width:640px){dialog.rg{height:calc(100vh - 32px)}.rg-cadre{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.rg-nav{flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid var(--trait)}.rg-nav button{white-space:nowrap;padding:8px 10px}.rg-nav svg{display:none}.rg-l:has(.rg-bascule){flex-wrap:nowrap}.rg-volets{padding:14px 18px}.rg-l,.rg-danger{flex-wrap:wrap}.rg-etat{text-align:left;max-width:none}}
.cmd{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin:8px 0 0;font-size:var(--t-texte)}
.cmd dt{font-weight:500}.cmd dd{margin:0;color:var(--doux)}
.ligne{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ligne output{min-width:3.5em;text-align:center;font-variant-numeric:tabular-nums}
details summary{cursor:pointer;font-size:var(--t-texte);font-weight:500;color:var(--lien)}
details form{margin-top:12px;display:grid;gap:10px}
.sep{border:0;border-top:1px solid var(--trait);margin:18px 0}
table{width:100%;border-collapse:collapse;font-size:var(--t-aide);font-variant-numeric:tabular-nums}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--trait);vertical-align:top}
th{font-weight:500;color:var(--doux)}
td:first-child{white-space:nowrap}td:nth-child(2){word-break:break-all;color:var(--doux)}
td.n{text-align:right;white-space:nowrap}
.chiffres{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:6px 0 16px}
.chiffres div{border:1px solid var(--trait);border-radius:12px;padding:10px 12px}
.chiffres b{display:block;font-size:var(--t-titre);font-weight:500;font-variant-numeric:tabular-nums}
.chiffres span{font-size:var(--t-aide);color:var(--doux)}

.lien{border:0;background:none;padding:0;color:var(--lien);text-decoration:underline;text-underline-offset:3px;cursor:pointer;font-size:inherit}
.attention{border-left:3px solid var(--alerte);padding:6px 0 6px 12px;color:var(--encre)!important}
.fiche{list-style:none;margin:10px 0 14px;padding:0;max-height:16rem;overflow:auto}
.fiche li{display:flex;align-items:flex-start;gap:8px;padding:8px 2px;border-bottom:1px solid var(--trait)}
.fiche label{flex:1;display:grid;grid-template-columns:auto 1fr;gap:2px 10px;align-items:center;font-weight:400;font-size:var(--t-texte);margin:0;cursor:pointer}
.fiche s,.fiche i{color:var(--pale)}.fiche small{grid-column:2;color:var(--alerte);font-size:var(--t-aide)}
.fiche input{width:17px;height:17px;accent-color:var(--accent)}
.icone.petit{width:28px;height:28px;font-size:18px}
.ajout input{flex:1;min-width:10rem}
.dico-outils{margin:4px 0 10px}.dico-outils input[type=search]{flex:1;min-width:12rem;padding:9px 12px;border:1px solid var(--trait);border-radius:10px;background:var(--fond);color:var(--encre);font-size:var(--t-texte)}
.dico-liste{max-height:22rem}
.dico-liste .origine{font-size:var(--t-aide);color:var(--pale);border:1px solid var(--trait);border-radius:999px;padding:1px 8px;white-space:nowrap}
.cal-table{width:100%;border-collapse:collapse;font-size:var(--t-texte)}
.cal-table td{padding:7px 4px;border-bottom:1px solid var(--trait);vertical-align:middle}
.cal-table td:first-child{white-space:nowrap;font-weight:500}
.cal-table td.res{color:var(--doux);font-size:var(--t-aide);width:100%}
.cal-table .bouton{margin:0}
.envoi{margin:14px 0 6px}

/* SpeechMike */
.sm{margin-left:auto}.sm[aria-pressed=true]{border-color:var(--ok);color:var(--encre)}
.sm[aria-pressed=true]::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--ok)}
.sm-table{margin:8px 0 12px}.sm-table td{padding:5px 8px;vertical-align:middle}.sm-table select{font:inherit;color:var(--encre);background:var(--fond);border:1px solid var(--trait);border-radius:8px;padding:5px 8px;max-width:16rem}
.sm-table tr.appui td{background:var(--fond)}.sm-table tr.appui td:first-child{color:var(--ok);font-weight:600}

/* Message temporaire */
#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:10px 12px 10px 18px;border-radius:12px;background:var(--toast);color:var(--toast-tx);font-size:var(--t-texte);box-shadow:0 10px 30px rgba(0,0,0,.25);z-index:20}
#toast button{border:0;background:transparent;color:inherit;font-weight:600;text-decoration:underline;cursor:pointer;padding:4px 6px}

/* Pied de page */
.pied{border-top:1px solid var(--trait);padding:14px clamp(16px,3vw,32px);display:flex;align-items:center;gap:10px 22px;flex-wrap:wrap;font-size:13px;color:var(--pale)}
.pied img{height:18px;width:auto;display:block}
.pied p{margin:0}
.pied-tx{display:flex;flex-direction:column;gap:2px;line-height:1.45}
.pied a{color:var(--doux);text-decoration:none}.pied a:hover{text-decoration:underline}
.pastille{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--trait);border-radius:999px;background:transparent;padding:4px 12px 4px 9px;font-size:13px;color:var(--doux);cursor:pointer}
.pastille svg{width:15px;height:15px}
.temoins{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
#reseau{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--trait);border-radius:999px;background:transparent;padding:5px 12px;font-size:13px;color:var(--doux);cursor:pointer}
#reseau:hover{border-color:var(--pale);color:var(--encre)}
#reseau .temoin{width:8px;height:8px;border-radius:50%;background:var(--ok)}
#reseau.alerte .temoin{background:var(--alerte)}
@media (max-width:640px){.lum-tx,.lum output{display:none}.lum input{width:64px}#aideBtn,#reglagesBtn{padding:6px 8px}.bt-tx{display:none}.outils{gap:2px}.marque span{display:none}kbd{display:none}.etat{order:3;flex-basis:100%;padding:0 4px}.actions{margin-left:auto}#reseau{text-align:left}.temoins{margin-left:0}#rec{min-width:0}#reseau{margin-left:0}.chiffres{grid-template-columns:1fr}}
</style>
<?php if ($s): ?>
<script type="module" src="app/page.js?v=<?= $v('page.js') + $v('moteur.js') + $v('reseau.js') + $v('retours.js') + $v('blocs.js') + $v('ocr.js') + $v('ocr-ia.js') + $v('remplacements.js') + $v('soulignes.js') + $v('speechmike.js') + $v('accords.js') + $v('fantome.js') + $v('mise-en-forme.js') ?>"></script>
<?php endif; ?>
</head>
<body>
<header class="entete">
  <a class="marque" href="/" title="nidervoice.com"><img class="logo-jour" src="/assets/nidervoice-logo.svg" width="125" height="24" alt="NiderVoice"><img class="logo-nuit" src="/assets/nidervoice-logo-sombre.svg" width="125" height="24" alt="NiderVoice"><span>Dictée</span></a>
<?php if ($s): ?>
  <div class="outils">
    <label class="lum" title="Assombrit tout l'écran ; le texte de la feuille reste lisible"><?= $icone('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>') ?><span class="lum-tx">Luminosité</span><input type="range" id="lum" min="0" max="100" step="1" value="100" aria-label="Luminosité de l'écran"><output id="lumTx">100 %</output></label>
    <button type="button" class="bouton leger petit" id="aideBtn" aria-label="Mode d'emploi"><?= $icone('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>') ?><span class="bt-tx">Mode d'emploi</span></button>
    <button type="button" class="icone" id="theme" title="Mode nuit" aria-label="Mode nuit" aria-pressed="false"><span class="lune"><?= $icone('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>') ?></span><span class="soleil"><?= $icone('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>') ?></span></button>
    <button type="button" class="bouton leger petit" id="reglagesBtn" aria-label="Réglages"><?= $icone('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>') ?><span class="bt-tx">Réglages</span></button>
  </div>
<?php endif; ?>
</header>
<main>
<?php if ($flash !== ''): ?><div class="flash"><?= h($flash) ?></div><?php endif; ?>
<?php if (!$s && $step === 'email'): ?>
  <form method="post" class="carte">
    <h1>Dictée en ligne</h1>
    <p>La reconnaissance se fait dans ce navigateur : ni le son ni le texte ne sont envoyés.</p>
    <input type="hidden" name="action" value="send">
    <label for="email">Adresse e-mail</label>
    <input type="email" id="email" name="email" required autocomplete="off">
    <button type="submit" class="bouton">Recevoir un code</button>
  </form>
<?php elseif (!$s): ?>
  <form method="post" class="carte">
    <h1>Code reçu</h1>
    <p>Saisissez le code à six chiffres envoyé à <?= h($pending) ?>.</p>
    <input type="hidden" name="action" value="verify">
    <input type="hidden" name="email" value="<?= h($pending) ?>">
    <label for="code">Code</label>
    <input type="text" id="code" name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" maxlength="7" required autocomplete="one-time-code">
    <button type="submit" class="bouton">Se connecter</button>
  </form>
<?php else: ?>
<div id="app" data-csrf="<?= h($s['csrf']) ?>" data-pk="<?= h(NV_DEPOT_PK) ?>">
  <form id="unlock" class="carte">
    <h1>Déverrouiller NiderVoice</h1>
    <p>Votre phrase secrète reste dans ce navigateur et n'est jamais envoyée.</p>
    <label for="phrase">Phrase secrète</label>
    <input type="password" id="phrase" autocomplete="current-password" required>
    <button type="submit" id="unlockBtn" class="bouton">Déverrouiller</button>
    <div id="loadBox" class="cache" aria-live="polite">
      <div class="ms-tete"><span id="loadTitre">Mise en service de NiderVoice</span><span id="loadPct">0 %</span></div>
      <p class="ms-intro">Dictée vocale<span id="loadOcr"> et lecture de texte dans les images</span> : NiderVoice fonctionne entièrement sur ce poste. Ses moteurs d'IA y sont installés maintenant.</p>
      <div class="ms-piste"><div class="ms-barre" id="loadBar"></div></div>
      <ol class="ms-etapes">
        <li id="ms0"><div class="ms-nom"><span class="ms-ic" aria-hidden="true">1</span>Accès autorisé</div><span class="ms-dt">Votre phrase secrète déverrouille NiderVoice ici. Elle n'est jamais transmise.</span></li>
        <li id="ms1"><div class="ms-nom"><span class="ms-ic" aria-hidden="true">2</span>Installation des moteurs</div><span class="ms-dt">Transférés puis activés sur ce poste uniquement.</span><span class="ms-vol"><span class="ms-point" aria-hidden="true"></span><span id="loadVol"></span></span></li>
        <li id="ms2"><div class="ms-nom"><span class="ms-ic" aria-hidden="true">3</span>Mise en service</div><span class="ms-dt">Les moteurs fonctionnent avec les ressources de votre ordinateur.</span></li>
        <li id="ms3"><div class="ms-nom"><span class="ms-ic" aria-hidden="true">4</span>Micro connecté</div><span class="ms-dt">Le son est traité directement par le moteur de dictée, sur ce poste.</span></li>
      </ol>
      <div class="ms-pied">
        <p class="ms-pourquoi"><b>Pourquoi un temps de préparation ?</b>Au lieu d'envoyer votre voix et vos documents vers des serveurs distants, NiderVoice installe ses moteurs d'IA sur votre poste. Rien ne quitte votre ordinateur.<span id="loadCache"> Aux ouvertures suivantes, ils sont déjà en place.</span></p>
        <p class="ms-tech">Clé PBKDF2-SHA-256 · moteur de dictée chiffré AES-256-GCM, intégrité vérifiée · exécution locale WebAssembly.</p>
      </div>
    </div>
  </form>

  <section id="work" class="cache" aria-label="Dictée">
    <div class="barre">
      <button id="rec" type="button" class="bouton"><span class="point"></span><span id="recTx">Dicter</span> <kbd>F2</kbd></button>
      <div class="etat"><div class="niveau" id="niveau" aria-hidden="true"><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="v"></i><i class="j"></i><i class="j"></i><i class="j"></i><i class="r"></i><i class="r"></i><i class="r"></i></div><span id="state" role="status">Prêt</span></div>
      <button type="button" id="smBtn" class="pastille sm" aria-pressed="false" title="Faire piloter cette page par les boutons du SpeechMike">SpeechMike : <span id="smTx">désactivé</span></button>
      <div class="actions">
        <button id="copy" type="button" class="bouton clair">Copier <kbd>F4</kbd></button>
        <span class="actions-sep" aria-hidden="true"></span>
        <button id="clear" type="button" class="bouton discret">Effacer</button>
      </div>
    </div>
    <div class="mef" role="toolbar" aria-label="Mise en forme en texte brut">
      <button type="button" class="bouton leger petit" data-mef="titre" title="Ligne en majuscules, soulignée de tirets (Ctrl+Alt+T)">Titre</button>
      <button type="button" class="bouton leger petit" data-mef="majuscules" title="Sélection en majuscules">Majuscules</button>
      <button type="button" class="bouton leger petit" data-mef="puces" title="Puces • (Ctrl+Alt+P)">• Puces</button>
      <button type="button" class="bouton leger petit" data-mef="numeros" title="Numéros 1) 2) 3) (Ctrl+Alt+N)">1) Numéros</button>
      <button type="button" class="bouton leger petit" data-mef="retrait" title="Retrait de 4 espaces (Tab)">Retrait</button>
      <button type="button" class="bouton leger petit" data-mef="sansRetrait" title="Retirer le retrait (Maj+Tab)">Retirer retrait</button>
    </div>
    <div class="zone">
    <div class="feuille-cadre">
      <textarea id="text" spellcheck="false" aria-label="Texte dicté" placeholder="Cliquez où le texte doit aller, puis dictez. Vous pouvez déplacer le curseur pendant la dictée."></textarea>
      <div id="calque" aria-hidden="true"></div>
      <div id="fantome" aria-hidden="true"></div>
      <div id="propCorr" class="prop-corr cache" role="dialog" aria-label="Correction automatique"><span id="propTx"></span><button type="button" class="bouton petit" id="propOui">Oui</button><button type="button" class="bouton leger petit" id="propNon">Non</button></div>
      <div id="bulleDoute" class="bulle-doute cache" role="tooltip"><b>La dictée a hésité sur ce mot</b>Reconnu avec peu de certitude : vérifiez-le. Le trait disparaît dès que vous corrigez le mot.</div>
    </div>
    <aside id="blocs" aria-label="Blocs de texte">
      <section class="ocr" aria-label="Indication depuis une image">
        <div class="titre-panneau"><h2>Indication</h2><div class="ocr-moteur"><span id="ocrMoteursTx"></span> · <button type="button" class="lien" id="ocrChanger" aria-expanded="false" aria-controls="ocrChoix">Changer</button></div></div>
        <div id="ocrDepot" class="depot" tabindex="0" role="button" aria-describedby="ocrAide">
          <b><kbd>Ctrl+V</kbd> pour coller l'image, n'importe où</b>
          <span id="ocrAide">ou glissez-la ici</span>
        </div>
        <div id="ocrChoix" class="ocr-choix cache" role="group" aria-label="Moteurs de lecture"></div>
        <div id="ocrApercu" class="ocr-apercu cache"><img id="ocrImg" alt="Image de l'indication"><button type="button" class="icone petit" id="ocrFermer" aria-label="Retirer l'image">×</button></div>
        <ul id="ocrResultats" class="ocr-resultats"></ul>
      </section>
      <div class="blocs-tete"><h2 title="Clic pour insérer au curseur, ou dire « ajouter » + nom du bloc">Mes blocs</h2><button type="button" class="bouton leger petit" id="blocNouveau">+ Nouveau</button></div>
      <div class="onglets" role="group" aria-label="Type de blocs">
        <button type="button" data-cat="tech" aria-pressed="true">Technique <span id="nbTech"></span></button>
        <button type="button" data-cat="cr" aria-pressed="false">Compte rendu <span id="nbCr"></span></button>
      </div>
      <input type="search" id="blocCherche" class="cache" placeholder="Chercher…" aria-label="Chercher un bloc" autocomplete="off">
      <ul id="blocListe" class="blocliste"></ul>
      <p id="blocVide" class="note cache"></p>
      <p id="blocEtat" class="note" role="status"></p>
    </aside>
    </div>
  </section>
  <div id="errBox" class="flash erreur cache" role="alert"></div>
  <dialog id="inactif" class="inactif">
    <div class="fen-corps">
      <h2>Toujours là ?</h2>
      <p>Sans activité, NiderVoice se déconnecte dans <b id="inactifReste">2:00</b>. La feuille sera effacée, pour le radiologue suivant sur ce poste.</p>
      <div class="ligne"><button type="button" class="bouton" id="inactifLa">Je suis là</button><button type="button" class="bouton leger" id="inactifSortir">Me déconnecter</button></div>
    </div>
  </dialog>
</div>

<dialog id="aide" class="large">
  <div class="fen-tete"><h2>Mode d'emploi</h2><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <ol class="mode">
      <li><b>Dicter.</b> Cliquez dans la feuille là où le texte doit aller, puis <kbd>F2</kbd> (ou « Dicter »). Le texte s'écrit au curseur à chaque pause. Vous pouvez déplacer le curseur pendant la dictée.</li>
      <li><b>Indication.</b> Dans le logiciel de l'hôpital, <kbd>Windows</kbd> + <kbd>Maj</kbd> + <kbd>S</kbd> et encadrez l'indication. Revenez ici, cliquez où elle doit aller, puis <kbd>Ctrl+V</kbd>, n'importe où sur la page. « Indication : » et le texte lu s'écrivent au curseur. L'image est lue sur ce poste ; elle ne part pas sur Internet.</li>
      <li><b>Blocs.</b> Un clic sur un bloc l'insère au curseur, ou dites « ajouter » + son nom. Pour en créer un : « + Nouveau ». Pour changer leur ordre, glissez-les à leur place. Dans un bloc, écrivez entre crochets ce qui change d'un patient à l'autre, par exemple « Nodule de [taille] mm » : après l'insertion, dictez la valeur puis dites « suivant » (ou <kbd>Tab</kbd>) pour passer au crochet suivant.</li>
      <li><b>Mots soulignés.</b> Un mot souligné d'une vague est un mot sur lequel la reconnaissance a hésité, ou un accord du pluriel à vérifier : relisez-le. Les accords certains (« multiples plage » → « plages ») sont faits tout seuls.</li>
      <li><b>Corrections.</b> Quand vous corrigez un mot à la main, la page propose de le remplacer toujours. La liste se modifie dans Réglages.</li>
      <li><b>SpeechMike.</b> Le bouton « SpeechMike » de la barre donne les boutons du micro à cette page ; cliquez à nouveau pour les rendre au logiciel de l'hôpital. Le rôle de chaque bouton se choisit dans Réglages.</li>
      <li><b>Mise en forme.</b> Les boutons au-dessus de la feuille agissent sur la ligne du curseur ou sur les lignes sélectionnées : titre en majuscules souligné de tirets, puces, numéros, retrait. Un second clic retire la mise en forme. Tout reste en texte simple, pour être gardé au collage dans le compte rendu.</li>
      <li><b>Copier.</b> <kbd>F4</kbd> copie tout le texte, à coller dans le compte rendu.</li>
    </ol>
    <h3>Commandes vocales</h3>
    <p>Dites la ponctuation :</p>
    <dl class="cmd">
      <dt>« point »</dt><dd>.</dd>
      <dt>« virgule »</dt><dd>,</dd>
      <dt>« deux points »</dt><dd>:</dd>
      <dt>« point-virgule »</dt><dd>;</dd>
      <dt>« point d'interrogation »</dt><dd>?</dd>
      <dt>« point d'exclamation »</dt><dd>!</dd>
      <dt>« ouvrez / fermez la parenthèse »</dt><dd>( )</dd>
      <dt>« à la ligne »</dt><dd>nouvelle ligne</dd>
      <dt>« deux points à la ligne »</dt><dd>deux-points, puis nouvelle ligne</dd>
      <dt>« point à la ligne »</dt><dd>point, puis nouvelle ligne</dd>
      <dt>« paragraphe » ou « nouveau paragraphe »</dt><dd>ligne vide</dd>
      <dt>« effacer ça »</dt><dd>retire la dernière phrase</dd>
      <dt>« ajouter » + nom d'un bloc</dt><dd>insère ce bloc au curseur (ex. « ajouter thorax normal »)</dd>
      <dt>« suivant » ou « champ suivant »</dt><dd>sélectionne la prochaine partie [à compléter] d'un bloc (aussi : touche Tab)</dd>
    </dl>
    <h3>Clavier</h3>
    <dl class="cmd"><dt><kbd>F2</kbd></dt><dd>démarrer ou arrêter la dictée</dd><dt><kbd>F4</kbd></dt><dd>copier tout le texte</dd><dt><kbd>Ctrl+Alt+T</kbd></dt><dd>titre</dd><dt><kbd>Ctrl+Alt+P</kbd></dt><dd>puces</dd><dt><kbd>Ctrl+Alt+N</kbd></dt><dd>numéros</dd><dt><kbd>Tab</kbd> / <kbd>Maj+Tab</kbd></dt><dd>retrait / retirer le retrait (Tab passe d'abord aux parties [à compléter] s'il y en a)</dd></dl>
    <h3>Le texte n'est pas enregistré</h3>
    <p>Copiez-le avant de fermer la page : il n'existe que dans ce navigateur.</p>
  </div>
</dialog>

<dialog id="reglages" class="rg">
  <div class="fen-tete rg-tete"><div><h2>Réglages</h2><p class="rg-compte">Compte : <?= h($s['email'] ?? '') ?></p></div><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="rg-cadre">
    <div class="rg-nav" role="tablist" aria-label="Sections des réglages">
      <button type="button" role="tab" id="rgT-aff" aria-controls="rg-aff" aria-selected="true"><?= $icone('<path d="M4 7V5h16v2M9 19h6M12 5v14"/>') ?>Affichage</button>
      <button type="button" role="tab" id="rgT-dic" aria-controls="rg-dic" aria-selected="false" tabindex="-1"><?= $icone('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>') ?>Dictée</button>
      <button type="button" role="tab" id="rgT-mic" aria-controls="rg-mic" aria-selected="false" tabindex="-1"><?= $icone('<rect x="8" y="2" width="8" height="14" rx="3"/><path d="M12 16v5M9 21h6"/>') ?>Micro</button>
      <button type="button" role="tab" id="rgT-cpt" aria-controls="rg-cpt" aria-selected="false" tabindex="-1"><?= $icone('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>') ?>Compte</button>
    </div>
    <div class="rg-volets">
      <section id="rg-aff" role="tabpanel" aria-labelledby="rgT-aff">
        <h3>Affichage</h3>
        <div class="rg-l"><div class="rg-tx"><span class="rg-nom">Taille du texte</span><span class="rg-aide">Dans la feuille de dictée</span></div>
          <div class="rg-taille"><button type="button" class="bouton leger petit" id="moins" aria-label="Texte plus petit">A−</button><output id="taille">18 px</output><button type="button" class="bouton leger petit" id="plus" aria-label="Texte plus grand">A+</button></div></div>
        <p class="rg-apercu" id="rgApercu">Pas d'épanchement articulaire. Ligaments croisés intacts.</p>
        <label class="rg-l"><span class="rg-tx"><span class="rg-nom">Souligner les hésitations</span><span class="rg-aide">Un trait ondulé repère les mots reconnus avec peu de certitude, à relire en priorité.</span></span><input type="checkbox" class="rg-bascule" id="soulignerOn" checked></label>
        <label class="rg-l"><span class="rg-tx"><span class="rg-nom">Accords simples du pluriel</span><span class="rg-aide">« multiples plage » devient « multiples plages ». Quand l'accord dépend du sens, rien n'est changé.</span></span><input type="checkbox" class="rg-bascule" id="accordsOn" checked></label>
      </section>
      <section id="rg-dic" role="tabpanel" aria-labelledby="rgT-dic" hidden>
        <h3>Dictée</h3>
        <label class="rg-l"><span class="rg-tx"><span class="rg-nom">Vider la feuille après Copier</span><span class="rg-aide">Le texte est copié, puis la feuille est vidée pour le compte rendu suivant. «&nbsp;Annuler&nbsp;» le remet pendant 8&nbsp;secondes.</span></span><input type="checkbox" class="rg-bascule" id="viderOn"></label>
        <button type="button" class="rg-l rg-lien" id="dicoOuvrir"><span class="rg-tx"><span class="rg-nom">Mon dictionnaire</span><span class="rg-aide" id="dicoResume"></span></span><span class="rg-act">Ouvrir <span class="rg-chev" aria-hidden="true">›</span></span></button>
        <button type="button" class="rg-l rg-lien" id="calOuvrir"><span class="rg-tx"><span class="rg-nom">Mes commandes vocales</span><span class="rg-aide" id="calResume"></span></span><span class="rg-act">Calibrer <span class="rg-chev" aria-hidden="true">›</span></span></button>
        <button type="button" class="rg-l rg-lien" id="ficheOuvrir"><span class="rg-tx"><span class="rg-nom">Mots à apprendre</span><span class="rg-aide">Les mots que vous avez corrigés à la main</span></span><span class="rg-act">Ouvrir <span class="rg-chev" aria-hidden="true">›</span></span></button>
        <div class="rg-l"><div class="rg-tx"><span class="rg-nom">Ordre des blocs</span><span class="rg-aide">« Mon ordre » : glissez un bloc à sa place dans la liste (au clavier : <kbd>Alt</kbd> + flèches).</span></div>
          <fieldset class="rg-seg" id="blocTri"><legend class="lecteur">Ordre des blocs</legend>
            <label><input type="radio" name="blocTri" value="perso" checked><span>Mon ordre</span></label>
            <label><input type="radio" name="blocTri" value="alpha"><span>Alphabétique</span></label>
          </fieldset></div>
      </section>
      <section id="rg-mic" role="tabpanel" aria-labelledby="rgT-mic" hidden>
        <h3>Micro SpeechMike</h3>
        <div class="rg-l"><div class="rg-tx"><span class="rg-nom">État</span><span class="rg-aide">Le bouton « SpeechMike » de la barre donne le micro à cette page ; cliquez à nouveau pour le rendre au logiciel de l'hôpital.</span></div><span class="rg-etat" id="smEtat"></span></div>
        <p class="rg-note">Appuyez sur un bouton du micro pendant que cette fenêtre est ouverte : sa ligne s'allume (rien d'autre ne se passe).</p>
        <table class="sm-table"><tbody id="smListe"></tbody></table>
        <details class="rg-plie" id="smAutresPli"><summary><span id="smAutresTx">Autres boutons</span></summary><table class="sm-table"><tbody id="smAutres"></tbody></table></details>
        <div class="rg-pied-volet"><button type="button" class="lien" id="smDefaut">Revenir aux réglages de départ</button><span id="smMsg" class="rg-note"></span></div>
      </section>
      <section id="rg-cpt" role="tabpanel" aria-labelledby="rgT-cpt" hidden>
        <h3>Compte</h3>
        <details class="rg-plie">
          <summary>Changer ma phrase secrète</summary>
          <form id="changeForm">
            <div><label for="p1">Nouvelle phrase (au moins 20 caractères)</label><input type="password" id="p1" minlength="20" required autocomplete="new-password"></div>
            <div><label for="p2">Répéter la nouvelle phrase</label><input type="password" id="p2" minlength="20" required autocomplete="new-password"></div>
            <div class="ligne"><button type="submit" class="bouton petit">Enregistrer</button><span id="changeMsg" class="rg-note"></span></div>
          </form>
        </details>
        <div class="rg-l"><div class="rg-tx"><span class="rg-nom">Session</span><span class="rg-aide">Fermée à la fermeture du navigateur, ou après 60 minutes sans activité.</span></div>
          <form method="post" id="sortie"><input type="hidden" name="action" value="logout"><input type="hidden" name="raison" id="sortieRaison" value=""><input type="hidden" name="csrf" value="<?= h($s['csrf']) ?>"><button type="submit" class="bouton leger petit">Se déconnecter</button></form></div>
        <p class="rg-note">Vos blocs et réglages sont chiffrés avant d'être enregistrés : le serveur ne peut pas les lire. Ils sont effacés automatiquement 12 mois après votre dernière utilisation.</p>
        <p class="rg-note" id="tech"></p>
        <div class="rg-danger">
          <div class="rg-tx"><span class="rg-nom">Supprimer mes blocs et réglages</span><span class="rg-aide" id="effacerMsg">Sur tous vos postes. Une confirmation est demandée.</span></div>
          <div class="rg-danger-bt"><button type="button" class="bouton leger petit danger" id="effacerDonnees">Supprimer…</button><button type="button" class="bouton petit danger plein cache" id="effacerConfirmer">Confirmer : tout supprimer</button></div>
        </div>
      </section>
    </div>
  </div>
  <div class="rg-pied"><span class="rg-note">Les changements sont enregistrés automatiquement.</span><button type="button" class="bouton leger petit" data-fermer>Fermer</button></div>
</dialog>

<dialog id="reseauFen" class="large">
  <div class="fen-tete"><h2>Échanges réseau de cette page</h2><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <div class="chiffres">
      <div><b id="rDictee">0</b><span>échanges pendant la dictée</span></div>
      <div><b id="rTotal">0</b><span>échanges depuis l'ouverture</span></div>
      <div><b id="rBloques">0</b><span>tentatives bloquées</span></div>
    </div>
    <p id="rResume"></p>
    <table><thead><tr><th>Contenu</th><th>Adresse</th><th class="n">Nombre</th><th class="n">Reçu</th><th class="n">Dernier</th></tr></thead><tbody id="rListe"></tbody></table>
    <h3>D'où viennent ces chiffres</h3>
    <p>Le navigateur tient lui-même le journal des échanges de la page ; ce tableau le lit. Une règle de sécurité de la page interdit toute connexion vers un autre site que celui-ci : le navigateur bloque la tentative et la compte ici.</p>
    <p>Pour un contrôle indépendant de la page : ouvrez l'outil « Réseau » du navigateur (touche F12), ou coupez Internet une fois le modèle chargé : la dictée continue de fonctionner.</p>
  </div>
</dialog>
<dialog id="dicoFen" class="large">
  <div class="fen-tete"><div class="fen-titre"><button type="button" class="retour cache" data-retour aria-label="Revenir aux réglages"><?= $icone('<path d="M15 6l-6 6 6 6"/>') ?>Réglages</button><h2>Mon dictionnaire</h2></div><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <p>Chaque mot de la liste est remplacé dès qu'il est dicté. Le dictionnaire est chiffré dans ce navigateur et vous suit sur tous vos postes.</p>
    <div class="ligne dico-outils">
      <input type="search" id="dicoCherche" placeholder="Chercher…" aria-label="Chercher dans le dictionnaire" autocomplete="off">
      <span class="note" id="dicoNombre"></span>
      <button type="button" class="bouton leger petit" id="dicoExport">Exporter</button>
      <button type="button" class="bouton leger petit" id="dicoImport">Importer</button>
      <input type="file" id="dicoFichier" accept=".csv,text/csv,text/plain" class="cache">
    </div>
    <form id="rempAjout" class="ligne ajout">
      <input type="text" id="rempEcrit" maxlength="40" placeholder="Écrit par erreur" aria-label="Écrit par erreur" required autocomplete="off">
      <input type="text" id="rempVoulu" maxlength="40" placeholder="Remplacer par" aria-label="Remplacer par" required autocomplete="off">
      <button type="submit" class="bouton leger">Ajouter</button>
    </form>
    <p id="rempMsg" class="note"></p>
    <ul id="rempListe" class="fiche dico-liste"></ul>
    <p id="rempVide" class="note">Aucune correction pour l'instant. Acceptez la proposition qui apparaît quand vous corrigez un mot dans la feuille, ou ajoutez-en ci-dessus.</p>
  </div>
</dialog>

<dialog id="calFen" class="large">
  <div class="fen-tete"><div class="fen-titre"><button type="button" class="retour cache" data-retour aria-label="Revenir aux réglages"><?= $icone('<path d="M15 6l-6 6 6 6"/>') ?>Réglages</button><h2>Calibrer mes commandes</h2></div><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <p>Dites chaque commande trois fois, à votre rythme. Si la dictée l'entend autrement (« deux poings » au lieu de « deux points »), la variante est ajoutée au dictionnaire : la commande sera reconnue ensuite. Aucun son n'est conservé.</p>
    <p id="calMsg" class="note"></p>
    <table class="cal-table"><tbody id="calListe"></tbody></table>
  </div>
</dialog>

<dialog id="ficheFen" class="large">
  <div class="fen-tete"><div class="fen-titre"><button type="button" class="retour cache" data-retour aria-label="Revenir aux réglages"><?= $icone('<path d="M15 6l-6 6 6 6"/>') ?>Réglages</button><h2>Mots à apprendre</h2></div><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <p>Les mots dictés que vous avez corrigés à la main. Ils servent à un réentraînement ciblé du modèle. Rien n'est envoyé sans votre clic.</p>
    <p class="attention">Cochez seulement des termes médicaux ou techniques. Jamais un nom de patient, une date, ni une phrase du compte rendu.</p>
    <p id="ficheVide" class="note">Aucune correction pour l'instant. Corrigez un mot dans un passage dicté, ou ajoutez-le ci-dessous.</p>
    <ul id="ficheListe" class="fiche"></ul>
    <form id="ficheAjout" class="ligne ajout">
      <input type="text" id="ajEcrit" maxlength="40" placeholder="Écrit par erreur (facultatif)" aria-label="Écrit par erreur" autocomplete="off">
      <input type="text" id="ajVoulu" maxlength="40" placeholder="Mot attendu" aria-label="Mot attendu" required autocomplete="off">
      <button type="submit" class="bouton leger">Ajouter</button>
    </form>
    <div class="ligne envoi"><button type="button" id="ficheEnvoyer" class="bouton" disabled>Cochez les mots à envoyer</button><span id="ficheMsg" class="note"></span></div>
    <p class="note">Au plus 3 mots de chaque côté, sans chiffres. La liste est chiffrée dans ce navigateur et ne peut être lue que sur le PC d'entraînement ; l'envoi apparaît dans le moniteur réseau.</p>
  </div>
</dialog>
<dialog id="blocFen">
  <div class="fen-tete"><h2 id="blocFenTitre">Nouveau bloc</h2><button type="button" class="icone" data-fermer aria-label="Fermer"><?= $icone('<path d="M6 6l12 12M18 6L6 18"/>') ?></button></div>
  <div class="fen-corps">
    <form id="blocForm">
      <fieldset><legend class="lecteur">Type de bloc</legend>
        <label><input type="radio" name="blocCat" value="tech" checked> Technique</label>
        <label><input type="radio" name="blocCat" value="cr"> Compte rendu</label>
      </fieldset>
      <div><label for="blocTitre">Nom du bloc (à dire après « ajouter »)</label>
      <input type="text" id="blocTitre" maxlength="60" required autocomplete="off" placeholder="ex. thorax normal"></div>
      <div><label for="blocTexte">Texte inséré, tel quel</label>
      <textarea id="blocTexte" maxlength="4000" required spellcheck="false"></textarea></div>
      <p class="note">Les parties à compléter vont entre crochets, par exemple « Nodule de [taille] mm du lobe [lobe] ». Après l'insertion, la première est sélectionnée : dictez sa valeur, puis dites « suivant » (ou Tab) pour passer à la suivante.</p>
      <p class="attention">Jamais de nom de patient, de date de naissance ni d'autre donnée personnelle dans un bloc.</p>
      <div class="ligne"><button type="submit" class="bouton">Enregistrer</button><button type="button" id="blocSupprimer" class="bouton leger cache">Supprimer</button><span id="blocMsg" class="note"></span></div>
    </form>
    <p class="note" id="blocNote">Les blocs sont chiffrés dans ce navigateur avant d'être enregistrés : le serveur ne peut pas les lire. Vous les retrouvez sur chaque poste après avoir déverrouillé le modèle.</p>
  </div>
</dialog>
<div id="toast" class="cache" role="status"><span id="toastTx"></span><button type="button" id="toastBtn">Annuler</button></div>
<?php endif; ?>
</main>
<footer class="pied">
  <a href="/" title="nidervoice.com"><img class="logo-jour" src="/assets/nidervoice-logo.svg" width="94" height="18" alt="NiderVoice"><img class="logo-nuit" src="/assets/nidervoice-logo-sombre.svg" width="94" height="18" alt="NiderVoice"></a>
  <div class="pied-tx"><p>NiderVoice est un logiciel de dictée. Ce n'est pas un dispositif médical. Relisez et validez le texte avant de l'utiliser.</p>
  <p><a href="/mentions-legales/">Mentions légales</a> · <a href="/confidentialite/">Confidentialité</a> · © 2026 NiderLabs</p></div>
<?php if ($s): ?>
  <div class="temoins">
  <button type="button" id="fiche" class="pastille cache" aria-haspopup="dialog"><?= $icone('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>') ?><span id="ficheTx"></span></button>
  <button type="button" id="reseau" class="cache" aria-haspopup="dialog"><span class="temoin"></span><span id="reseauTx"></span></button>
  </div>
<?php endif; ?>
</footer>
</body>
</html>
