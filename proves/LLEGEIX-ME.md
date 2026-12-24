# Proves de navegador

Recorren l'app com ho faria una persona, amb partides d'exemple o un Chess.com simulat. Cal Playwright amb Chromium.

    npm run build
    node proves/obertures.cjs            # la versió local (dist)
    node proves/obertures.cjs <adreça>   # la publicada

Si surt `FAIL`, `ERR` o `DESBORDA`, hi ha un problema. Amb més de tres alhora el motor va lent i en pot fallar alguna: cal repetir-la sola. Les captures es desen a la carpeta temporal `gambit-fotos`.
