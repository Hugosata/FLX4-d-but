# Premier Mix

Coach DJ pour le Pioneer DDJ-FLX4 : parcours du niveau 0 à expert, analyse de morceaux (BPM, clé, structure),
sons compatibles, transitions entre deux morceaux avec aperçu audio, préparation de set, platines virtuelles,
studio d'édits, exercices d'oreille.

Site statique : HTML, CSS et JavaScript, sans serveur ni base de données.
Les morceaux déposés sont analysés dans le navigateur et ne sont jamais envoyés.
La progression est enregistrée dans le navigateur de chaque utilisateur (localStorage).

## Mettre en ligne avec GitHub Pages

1. Crée un dépôt public sur GitHub (par exemple `premier-mix`).
2. Envoie le contenu de ce dossier à la racine du dépôt (bouton « Add file > Upload files », puis « Commit changes »).
3. Dans le dépôt : Settings > Pages > Source « Deploy from a branch », branche `main`, dossier `/ (root)`, Save.
4. Après une ou deux minutes, le site est en ligne à `https://<ton-pseudo>.github.io/premier-mix/`.

## Tester sur ton ordinateur

Le fichier `index.html` ne marche pas en double-clic (l'analyse audio utilise un Web Worker).
Lance un petit serveur dans ce dossier, par exemple : `python3 -m http.server 8000`, puis ouvre `http://localhost:8000`.

## Marques

Outil indépendant, non affilié à Pioneer DJ ou AlphaTheta. DDJ-FLX4 et rekordbox sont des marques de leurs propriétaires.
