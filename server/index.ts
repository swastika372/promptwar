import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { MAX_HINTS, MAX_TURNS } from './conceptNotes.js';
import {
  createSession,
  getSession,
  resetSession,
  SessionState,
  signSessionState,
  verifySessionToken,
  withSessionLock,
} from './sessionStore.js';
import { processLearnerTurn, requestHint, revealSolution } from './tutorEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : true,
    methods: ['GET', 'POST'],
  }),
);
app.use(express.json({ limit: '32kb' }));

// Simple per-IP in-memory rate limiter (120 req / min)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  bucket.count += 1;
  if (bucket.count > 120) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    return;
  }
  next();
}
app.use('/api', rateLimit);

// Zod schemas
const MessageBodySchema = z.object({
  message: z.string().max(2000, 'Message must be 2000 characters or fewer.'),
  turnId: z.string().min(1).max(100).optional(),
  token: z.string().optional(),
});

const TokenOnlySchema = z
  .object({
    token: z.string().optional(),
  })
  .optional();

const ProblemBodySchema = z.union([
  z.object({
    useDefault: z.literal(true),
    token: z.string().optional(),
  }),
  z.object({
    array: z
      .array(z.number().int())
      .min(3, 'Please provide between 3 and 15 integers.')
      .max(15, 'Please provide between 3 and 15 integers.'),
    target: z.number().int(),
    token: z.string().optional(),
  }),
]);

function validateRequestToken(req: Request, res: Response, sessionId: string): boolean {
  const headerToken = req.header('x-session-token');
  const bodyToken = typeof req.body?.token === 'string' ? req.body.token : undefined;
  const token = headerToken ?? bodyToken;
  if (token !== undefined && !verifySessionToken(token, sessionId)) {
    res.status(400).json({ error: 'Invalid or tampered session token.' });
    return false;
  }
  return true;
}

function formatSessionResponse(
  session: SessionState,
  extra?: { usedFallback?: boolean },
) {
  const { trace, processedTurnIds: _turnIds, ...publicSession } = session;
  const effectiveMaxHints = session.clarifyingQuestionUsed ? 1 : MAX_HINTS;
  return {
    session: publicSession,
    token: signSessionState(session),
    config: {
      array: session.array,
      target: session.target,
      isCustomProblem: session.isCustomProblem,
      maxTurns: MAX_TURNS,
      maxHints: effectiveMaxHints,
      workedSteps: session.status !== 'active' ? trace.steps : undefined,
      foundIndex: session.status !== 'active' ? trace.foundIndex : undefined,
      checksCount: session.status !== 'active' ? trace.checksCount : undefined,
      checkedIndices: session.status !== 'active' ? trace.checkedIndices : undefined,
    },
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    ...extra,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

app.post('/api/session', (_req, res) => {
  const session = createSession();
  res.status(201).json(formatSessionResponse(session));
});

app.get('/api/session/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  if (!validateRequestToken(req, res, session.id)) return;
  res.json(formatSessionResponse(session));
});

app.post('/api/session/:id/message', async (req, res) => {
  const sessionId = req.params.id;
  const session = getSession(sessionId);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (!validateRequestToken(req, res, sessionId)) return;

  const parsed = MessageBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request body.' });
    return;
  }

  try {
    const outcome = await withSessionLock(sessionId, async () => {
      const current = getSession(sessionId)!;
      if (
        parsed.data.turnId &&
        current.processedTurnIds.has(parsed.data.turnId)
      ) {
        return { conflict: false as const, result: { session: current, usedFallback: false } };
      }
      if (current.status !== 'active') {
        return { conflict: true as const };
      }
      const result = await processLearnerTurn(
        current,
        parsed.data.message,
        parsed.data.turnId,
      );
      return { conflict: false as const, result };
    });

    if (outcome.conflict) {
      res.status(409).json({ error: 'This run has already ended. Start a new run to continue.' });
      return;
    }

    res.json(
      formatSessionResponse(outcome.result.session, {
        usedFallback: outcome.result.usedFallback,
      }),
    );
  } catch {
    res.status(500).json({ error: 'Unable to process your response right now. Please try again.' });
  }
});

app.post('/api/session/:id/hint', async (req, res) => {
  const sessionId = req.params.id;
  const session = getSession(sessionId);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (!validateRequestToken(req, res, sessionId)) return;

  const parsed = TokenOnlySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  try {
    const outcome = await withSessionLock(sessionId, async () => {
      const current = getSession(sessionId)!;
      if (current.status !== 'active') {
        return { status: 409 as const, error: 'This run has already ended.' };
      }
      const effectiveMaxHints = current.clarifyingQuestionUsed ? 1 : MAX_HINTS;
      if (current.hintCount >= effectiveMaxHints) {
        return {
          status: 400 as const,
          error: `All ${effectiveMaxHints} hints have already been used in this run.`,
        };
      }
      const result = await requestHint(current);
      return { status: 200 as const, result };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    res.json(
      formatSessionResponse(outcome.result.session, {
        usedFallback: outcome.result.usedFallback,
      }),
    );
  } catch {
    res.status(500).json({ error: 'Unable to generate a hint right now. Please try again.' });
  }
});

app.post('/api/session/:id/problem', (req, res) => {
  const existing = getSession(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (!validateRequestToken(req, res, existing.id)) return;

  const parsed = ProblemBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid problem input.' });
    return;
  }

  if ('useDefault' in parsed.data) {
    const updated = createSession(req.params.id);
    res.json(formatSessionResponse(updated));
    return;
  }

  const { array: parsedArray, target } = parsed.data;
  for (let i = 1; i < parsedArray.length; i++) {
    if (parsedArray[i] <= parsedArray[i - 1]) {
      res.status(400).json({
        error: 'The array must be sorted in strictly ascending order (no duplicates).',
      });
      return;
    }
  }

  const updated = createSession(req.params.id, parsedArray, target);
  res.json(formatSessionResponse(updated));
});

app.post('/api/session/:id/reveal', async (req, res) => {
  const sessionId = req.params.id;
  const session = getSession(sessionId);
  if (!session) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (!validateRequestToken(req, res, sessionId)) return;

  const outcome = await withSessionLock(sessionId, async () => {
    const current = getSession(sessionId)!;
    if (current.status !== 'active') {
      return { conflict: true as const };
    }
    const updated = revealSolution(current);
    return { conflict: false as const, updated };
  });

  if (outcome.conflict) {
    res.status(409).json({ error: 'This run has already ended.' });
    return;
  }

  res.json(formatSessionResponse(outcome.updated));
});

app.post('/api/session/:id/reset', (req, res) => {
  const existing = getSession(req.params.id);
  if (existing && !validateRequestToken(req, res, existing.id)) return;
  const updated = resetSession(req.params.id);
  res.json(formatSessionResponse(updated));
});

// Reject invalid JSON bodies cleanly without leaking stack traces
app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Malformed JSON request.' });
    return;
  }
  next(err);
});

if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(__dirname, '../dist');
  app.use(express.static(distDir));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

if (process.env.SKIP_LISTEN !== '1') {
  app.listen(PORT, () => {
    console.log(`Binary Buddy server listening on http://localhost:${PORT}`);
  });
}
