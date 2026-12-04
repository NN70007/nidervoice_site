<?php
/**
 * Moteurs de lecture d'image (OCR) de la dictée : sert, à une session ouverte seulement, les fichiers rangés hors du
 * dossier public dans <données>/ocr/ (Tesseract, onnxruntime, modèles TrOCR et Florence-2, tous sous licence
 * Apache 2.0 ou MIT). L'image à lire ne passe jamais par ici : elle est lue dans le navigateur.
 * Ne fait PAS : aucun envoi, aucune écriture ; refuse tout chemin hors de ocr/ (« .. », caractères spéciaux).
 * Gère les demandes partielles (Range) pour que le navigateur ne télécharge pas deux fois un gros modèle.
 */
declare(strict_types=1);
require_once __DIR__ . '/lib/base.php';

nv_headers("default-src 'none'; frame-ancestors 'none'");
header_remove('Cache-Control');
try {
    if (!nv_session()) {
        http_response_code(403);
        exit;
    }
    $p = (string) ($_GET['p'] ?? '');
    if (!preg_match('#^[A-Za-z0-9_-][A-Za-z0-9._/-]{0,200}$#', $p) || str_contains($p, '..') || str_contains($p, '//')) {
        http_response_code(404);
        exit;
    }
    $f = nv_data_dir() . '/ocr/' . $p;
    if (!is_file($f)) {
        http_response_code(404);
        exit;
    }
    $types = ['js' => 'text/javascript', 'mjs' => 'text/javascript', 'wasm' => 'application/wasm', 'json' => 'application/json'];
    header('Content-Type: ' . ($types[strtolower(pathinfo($f, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
    header('Cache-Control: private, max-age=2592000'); // fichiers publics et figés : gardés 30 jours par ce navigateur
    header('Accept-Ranges: bytes');
    $taille = filesize($f);
    $debut = 0;
    $fin = $taille - 1;
    if (preg_match('/^bytes=(\d+)-(\d*)$/', (string) ($_SERVER['HTTP_RANGE'] ?? ''), $m)) {
        $debut = (int) $m[1];
        $fin = $m[2] === '' ? $fin : min($fin, (int) $m[2]);
        if ($debut > $fin) {
            http_response_code(416);
            header("Content-Range: bytes */$taille");
            exit;
        }
        http_response_code(206);
        header("Content-Range: bytes $debut-$fin/$taille");
    }
    header('Content-Length: ' . ($fin - $debut + 1));
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    $h = fopen($f, 'rb');
    fseek($h, $debut);
    $reste = $fin - $debut + 1;
    while ($reste > 0 && !feof($h)) {
        $bout = fread($h, (int) min(1048576, $reste));
        echo $bout;
        $reste -= strlen($bout);
    }
    fclose($h);
} catch (Throwable $e) {
    error_log('Dictée NiderVoice (o) : ' . $e->getMessage());
    http_response_code(500);
}
