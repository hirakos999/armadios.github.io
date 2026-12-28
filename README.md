# Armadio

Sito personale (GitHub Pages) con ricerche Vinted pronte nella mia taglia: per ogni categoria
(giacche, cappotti, blazer, maglioni, felpe, t-shirt e polo, camicie, jeans, pantaloni, scarpe,
ciabatte) ci sono i modelli, con le marche divise in tre livelli (top, nicchia, commerciali).
Ogni marca è un link a Vinted con categoria, taglia, condizioni e ordine già impostati.

- `data.js`: catalogo (categorie, modelli, marche, taglie, id Vinted). Si modifica a mano.
- `immagini.js`: copertine, generate con `python cli.py sito-immagini` dal progetto vinted.
- `app.js`, `style.css`, `index.html`: il sito, statico, senza build.

Ogni modello ha un "gancio" per gli abbinamenti (formalità 1-5 e famiglie di stile), base per la
futura sezione armadio.
