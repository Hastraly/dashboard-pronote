import { Router } from 'express';
import * as pawnote from 'pawnote';

export const apiRouter = Router();

// Middleware: check authentication
apiRouter.use((req, res, next) => {
  if (!req.session.pronote) {
    return res.status(401).json({ error: 'Non connecté. Veuillez vous connecter.' });
  }
  next();
});

// Helper: reconnect to PRONOTE per request (pawnote sessions are short-lived)
async function getHandle(session) {
  const { url, username, password, accountType } = session.pronote;
  const instance = await pawnote.instance(url);
  const kind = accountType === 'parent'
    ? pawnote.AccountKind.PARENT
    : pawnote.AccountKind.STUDENT;
  return pawnote.loginCredentials(instance, { username, password, kind });
}

// GET /api/grades - All grades from all periods
apiRouter.get('/grades', async (req, res) => {
  try {
    const handle = await getHandle(req.session);
    const overview = await pawnote.gradesOverview(handle, {});

    const periods = overview.periods || [];
    const result = [];

    for (const period of periods) {
      const subjects = [];
      for (const subject of (period.subjects || [])) {
        const grades = (subject.grades || []).map(g => ({
          id: g.id,
          value: g.student?.value ?? null,
          outOf: g.outOf?.value ?? 20,
          coefficient: g.coefficient ?? 1,
          description: g.description || '',
          date: g.date ? new Date(g.date).toISOString() : null,
          isAbsent: g.student?.kind === pawnote.GradeKind.ABSENT,
          isExempted: g.student?.kind === pawnote.GradeKind.EXEMPTED,
        }));

        subjects.push({
          name: subject.name,
          color: subject.color || '#6366f1',
          average: subject.student?.value ?? null,
          classAverage: subject.class?.value ?? null,
          min: subject.min?.value ?? null,
          max: subject.max?.value ?? null,
          outOf: subject.outOf?.value ?? 20,
          coefficient: subject.coefficient ?? 1,
          grades
        });
      }

      result.push({
        id: period.id,
        name: period.name,
        generalAverage: period.student?.value ?? null,
        classAverage: period.class?.value ?? null,
        subjects
      });
    }

    res.json({ periods: result });
  } catch (err) {
    console.error('[Grades error]', err.message);
    res.status(500).json({ error: `Erreur: ${err.message}` });
  }
});

// GET /api/evaluations - Skills evaluations
apiRouter.get('/evaluations', async (req, res) => {
  try {
    const handle = await getHandle(req.session);
    const evals = await pawnote.evaluations(handle, {});
    res.json({ evaluations: evals || [] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
