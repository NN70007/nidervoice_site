<?php
/**
 * Blocs de texte de la dictée : garde la liste DÉJÀ CHIFFRÉE dans le navigateur (AES-GCM, clé dérivée de la clé
 * du modèle, que le serveur n'a jamais), une par adresse e-mail connectée, pour la retrouver sur chaque poste.
 * GET : renvoie la liste chiffrée (ou null) et rafraîchit sa date (effacée 12 mois après la dernière ouverture,
 * voir nv_purger). POST : la remplace (l'ancienne est gardée en .precedent). POST ?effacer=1 : efface tout, tout de suite.
 * Ne fait PAS : le serveur ne peut pas lire les blocs ; aucun texte de compte rendu n'est reçu ici.
 * Limites : 512 Ko par liste, 300 enregistrements par jour.
 */
declare(strict_types=1);
require_once __DIR__ . '/lib/base.php';

const NV_BLOCS_MAX = 524288;
const NV_BLOCS_PAR_JOUR = 300;

nv_headers("default-src 'none'; frame-ancestors 'none'");
header('Content-Type: application/json; charset=utf-8');
try {
    $s = nv_session();
    if (!$s || !hash_equals($s['csrf'], (string) ($_SERVER['HTTP_X_CSRF'] ?? ''))) {
        http_response_code(403);
        exit('{"ok":false}');
    }
    $d = nv_data_dir() . '/blocs';
    if (!is_dir($d) && !@mkdir($d, 0700, true)) {
        throw new RuntimeException('Dossier des blocs inaccessible');
    }
    $f = $d . '/' . hash('sha256', $s['email']) . '.json';
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        if (is_file($f)) {
            @touch($f);
        }
        echo '{"ok":true,"d":' . (is_file($f) ? (string) file_get_contents($f) : 'null') . '}';
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_GET['effacer'] ?? '') === '1') {
        foreach ([$f, "$f.precedent", "$f.tmp"] as $x) {
            if (is_file($x) && !@unlink($x)) {
                throw new RuntimeException('Effacement impossible');
            }
        }
        nv_log($s['email'], 'blocs effacés');
        echo '{"ok":true}';
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        exit('{"ok":false}');
    }
    $j = json_decode((string) file_get_contents('php://input', false, null, 0, NV_BLOCS_MAX * 2), true);
    $iv = base64_decode((string) ($j['iv'] ?? ''), true);
    $c = base64_decode((string) ($j['c'] ?? ''), true);
    if (!is_array($j) || ($j['v'] ?? null) !== 1 || $iv === false || strlen($iv) !== 12
        || $c === false || strlen($c) < 17 || strlen($c) > NV_BLOCS_MAX) {
        http_response_code(400);
        exit('{"ok":false}');
    }
    $db = nv_db();
    $jour = 'blocs_' . date('Ymd');
    $st = $db->prepare('SELECT v FROM meta WHERE k = ?');
    $st->execute([$jour]);
    $n = (int) $st->fetchColumn();
    if ($n >= NV_BLOCS_PAR_JOUR) {
        http_response_code(429);
        exit('{"ok":false}');
    }
    $db->prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$jour, (string) ($n + 1)]);
    if (is_file($f)) {
        @copy($f, "$f.precedent");
    }
    file_put_contents("$f.tmp", json_encode(['v' => 1, 'iv' => base64_encode($iv), 'c' => base64_encode($c)]));
    @chmod("$f.tmp", 0600);
    rename("$f.tmp", $f);
    echo '{"ok":true}';
} catch (Throwable $e) {
    error_log('Dictée NiderVoice (blocs) : ' . $e->getMessage());
    http_response_code(500);
    echo '{"ok":false}';
}
