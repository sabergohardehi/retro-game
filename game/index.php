<?php
declare(strict_types=1);

/**
 * Shared-hosting entry. The simulation stays in the browser.
 * Relative URLs keep the game working in a subdirectory.
 */
$script = str_replace('\\', '/', (string) ($_SERVER['SCRIPT_NAME'] ?? '/index.php'));
$base = rtrim(dirname($script), '/');
if ($base === '/' || $base === '\\' || $base === '.') {
    $base = '';
}
$base = htmlspecialchars($base, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

header('Content-Type: text/html; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>Lowtown</title>
  <meta name="description" content="Lowtown is a top-down block district. Walk the streets, aim, and bring buildings down for scrap.">
  <meta name="theme-color" content="#121418">
  <link rel="stylesheet" href="<?= $base ?>/assets/css/game.css">
</head>
<body>
  <div id="lowtown-root" class="lt-root"></div>
  <script type="module">
    import { mountLowtown } from "<?= $base ?>/src/boot.js";
    const root = document.getElementById("lowtown-root");
    if (root) mountLowtown(root);
  </script>
</body>
</html>
