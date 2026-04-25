import { Router } from 'express';
import * as pawnote from 'pawnote';

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const { url, username, password, accountType } = req.body;

  if (!url || !username || !password) {
    return res.status(400).json({ error: 'URL, identifiant et mot de passe requis.' });
  }

  try {
    const cleanedURL = pawnote.cleanURL(url);
    const instance = await pawnote.instance(cleanedURL);

    const kind = accountType === 'parent'
      ? pawnote.AccountKind.PARENT
      : pawnote.AccountKind.STUDENT;

    const handle = await pawnote.loginCredentials(instance, {
      username,
      password,
      kind
    });

    // Store session handle info (serialize what we need)
    req.session.pronote = {
      url: cleanedURL,
      username,
      password,
      accountType: accountType || 'student',
      loggedInAt: Date.now()
    };

    // Get account info immediately
    const acc = await pawnote.account(handle);
    req.session.userInfo = {
      name: acc.studentName || acc.name || username,
      class: acc.studentClass || '',
      school: acc.school || ''
    };

    res.json({
      success: true,
      user: req.session.userInfo
    });
  } catch (err) {
    console.error('[Login error]', err.message);
    if (err instanceof pawnote.BadCredentialsError) {
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }
    if (err instanceof pawnote.UnreachableError) {
      return res.status(503).json({ error: 'Serveur PRONOTE inaccessible. Vérifiez l\'URL.' });
    }
    res.status(500).json({ error: `Erreur de connexion: ${err.message}` });
  }
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

authRouter.get('/me', (req, res) => {
  if (!req.session.pronote) {
    return res.status(401).json({ error: 'Non connecté' });
  }
  res.json({ user: req.session.userInfo, loggedIn: true });
});
