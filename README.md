# 🎓 NoteScope — Dashboard PRONOTE

**Stack :** Node.js 20 + Express + [Pawnote](https://github.com/LiterateInk/Pawnote.js)

## ▶️ Lancer en local

```bash
npm install
npm start
# → http://localhost:8000
```

## 🚀 Déployer sur Leapcell (100% gratuit, sans carte bancaire)

> **Leapcell** permet de déployer jusqu'à 20 projets gratuitement, sans carte bancaire.

### Étapes :

1. **Pousse ce projet sur GitHub** :
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/TON_PSEUDO/pronote-dashboard.git
   git push -u origin main
   ```

2. Crée un compte sur [leapcell.io](https://leapcell.io) (avec GitHub ou Google)

3. Clique **"New Service"** → **"Import from GitHub"**

4. Sélectionne ton dépôt `pronote-dashboard`

5. Configure :
   - **Runtime** : Node.js
   - **Build command** : `npm install`
   - **Start command** : `npm start`
   - **Port** : `8000`

6. Dans **"Environment Variables"**, ajoute :
   - `SESSION_SECRET` → une chaîne aléatoire longue (ex: `monSuperSecret123`)
   - `PORT` → `8000`

7. Clique **"Deploy"** ✅

Ton app sera disponible sur une URL `*.leapcell.dev` en quelques minutes.

## ✨ Fonctionnalités

- 🔐 Connexion PRONOTE (élève ou parent)
- 📊 Vue d'ensemble : moyenne générale, graphiques, dernières notes
- 📚 Détail par matière avec min/max/moyenne de classe
- 🎯 Simulateur : impact d'une future note sur ta moyenne
- 📈 Statistiques avancées : médiane, écart-type, toi vs la classe
