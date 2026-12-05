# Ma Forme — suivi du poids et programme sportif

Appli web gratuite (téléphone et ordinateur) avec connexion par e-mail et mot de passe.

- **Hébergement des pages** : GitHub Pages (gratuit)
- **Comptes + données** : Supabase (offre gratuite)
- **Modification du code** : Working Copy sur iPhone/iPad, ou directement sur github.com

---

## 0. Tester tout de suite (mode démo)

Tant que `js/config.js` ne contient pas les clés Supabase, l'appli tourne en **mode démo** :
les comptes et les données restent dans le navigateur de l'appareil. C'est pratique pour essayer,
mais rien n'est partagé ni sauvegardé en ligne.

---

## 1. Mettre le code sur GitHub

1. Crée un compte gratuit sur https://github.com
2. Crée un dépôt : **New repository** → nom `ma-forme` → **Public** → *Create*.
   (GitHub Pages gratuit exige un dépôt public. Seul le code est visible ; tes données, elles,
   sont dans Supabase et protégées par mot de passe.)
3. Envoie les fichiers dans le dépôt, avec l'une de ces deux méthodes :
   - **Avec Working Copy** : *Clone repository* → ton dépôt `ma-forme`. Ensuite, depuis l'app
     Fichiers, copie le contenu du zip dans le dossier du dépôt. Dans Working Copy :
     *Commit* puis *Push*. Selon ta version de Working Copy, le *Push* peut demander l'achat
     de la version Pro.
   - **Sans Working Copy** : sur github.com, dans le dépôt, choisis *Add file* → *Upload files*,
     puis glisse tous les fichiers et dossiers du zip.

## 2. Mettre l'appli en ligne (GitHub Pages)

Dans le dépôt : **Settings → Pages → Branch : `main` / `(root)` → Save**.
Après une minute, l'appli est disponible à l'adresse `https://TON-PSEUDO.github.io/ma-forme/`.

Sur iPhone : ouvre l'adresse dans Safari → *Partager* → **Sur l'écran d'accueil**. L'appli
s'ouvre alors comme une vraie appli.

## 3. Créer la base de données (Supabase)

1. Crée un compte sur https://supabase.com → **New project** (choisis la région Europe,
   par exemple Paris ou Francfort).
2. Menu **SQL Editor** → *New query* → colle tout le contenu de `supabase/schema.sql` → **Run**.
3. Menu **Project Settings → API** : copie **Project URL** et la clé **anon public**.
4. Colle ces deux valeurs dans `js/config.js` :
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```
   La clé *anon* peut être publique sans risque : les règles de sécurité du fichier SQL
   empêchent chaque utilisateur de voir les données des autres.
   **Ne colle jamais la clé `service_role`.**
5. **Authentication → URL Configuration** : dans *Site URL*, mets l'adresse GitHub Pages
   (nécessaire pour l'e-mail « mot de passe oublié »).
6. Commit et push.

## 4. Créer ton compte et ceux de tes proches

Par défaut, `inscriptionOuverte: false` : personne ne peut créer de compte depuis l'appli.

- Dans Supabase, va dans **Authentication → Users → Add user → Create new user**, saisis
  l'e-mail et le mot de passe, et coche *Auto Confirm User*.
- Fais-le pour toi, puis pour chaque proche. Chacun complète son profil (poids, objectif,
  matériel…) lors de sa première connexion.

Si tu préfères que tes proches s'inscrivent eux-mêmes, mets `inscriptionOuverte: true` dans
`config.js`. Dans ce cas, toute personne qui a le lien peut créer un compte.

---

## Modifier l'appli facilement

| Je veux… | Fichier |
|---|---|
| Changer le nom, les minutes de cardio, le seuil d'IMC « sans sauts » | `js/config.js` |
| Ajouter, retirer ou modifier un exercice ou un matériel | `js/exercices.js` |
| Changer les séries, répétitions et temps de repos par niveau | `js/programme.js` (tableau `RENFO`, en haut) |
| Changer les couleurs | `css/style.css` (variables en haut) |
| Modifier les écrans | `js/app.js` |

Après chaque modification : **Commit + Push**. GitHub Pages se met à jour en 1 à 2 minutes
(rafraîchis la page, ou ferme puis rouvre l'appli).

## Fonctionnement du programme sportif

- **Endurance** : on commence doucement (60 min par semaine pour un profil sédentaire), puis
  on ajoute 10 min chaque semaine jusqu'à 250 min. L'OMS recommande 150 à 300 min d'activité
  modérée par semaine, et l'ACSM conseille de monter progressivement jusqu'à environ 250 min
  pour une perte de poids nette.
- **Renforcement** : au moins 2 séances par semaine, en circuit, avec des séries et des
  répétitions adaptées au niveau (de 0 à 4).
- **Articulations** : avec un IMC ≥ 35, ou une gêne aux genoux ou au dos, l'appli ne propose
  que des exercices à faible impact (pas de sauts ni de course). C'est conforme à la HAS, qui
  conseille de privilégier les activités en décharge ou à faible impact, comme le vélo ou la
  natation.
- **Adaptation automatique** :
  - 3 séances d'affilée jugées « trop facile » ou « facile » → niveau +1.
  - 2 séances « trop dur » d'affilée, ou une douleur signalée → niveau −1.
- **Lieu** : on choisit *Maison* ou *Salle* chaque jour. Seuls les exercices compatibles avec
  le matériel coché dans le profil sont proposés.
- **Séances** : la même date donne toujours la même séance, et les exercices changent d'un
  jour à l'autre.

⚠️ Cette appli ne remplace pas un avis médical. Avec un IMC ≥ 35, la HAS conseille de
consulter avant de pratiquer une activité intense.

Sources : HAS, « Surpoids et obésité de l'adulte — prescription d'activité physique » (2022) ;
OMS, lignes directrices sur l'activité physique (2020) ; ACSM Position Stand (2009).
