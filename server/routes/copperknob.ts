import { Router } from 'express';
import { findByRef, isEnabled, mostPopular, search } from '../features/copperknob/flow.ts';
import { refSchema, searchInputSchema } from '../features/copperknob/operations.ts';
import { prepareInput } from './prepare-input.ts';

const prepareSearch = prepareInput(
  (req) => req.query,
  (input) => {
    const parsed = searchInputSchema.safeParse(input);
    return parsed.success ? { value: parsed.data } : { error: 'invalid_search' as const };
  },
);

const prepareRef = prepareInput(
  (req) => req.params,
  (input) => {
    const ref =
      typeof input === 'object' && input !== null && 'ref' in input ? input.ref : undefined;
    const parsed = refSchema.safeParse(ref);
    return parsed.success ? { value: parsed.data } : { error: 'invalid_ref' as const };
  },
);

export function createCopperKnobRouter(): Router {
  const router = Router();
  router.get('/status', async (_req, res) => {
    const result = await isEnabled();
    if ('error' in result) {
      res.status(result.error === 'rate_limited' ? 429 : 503).json({ error: result.error });
      return;
    }
    res.json({ enabled: result.value });
  });
  router.get('/search', prepareSearch, async (_req, res) => {
    const input = res.locals.input;
    if ('exception' in input) throw input.exception;
    if ('error' in input) {
      res.status(400).json({ error: 'Invalid search query' });
      return;
    }
    const result = await search(input.value);
    if ('error' in result) {
      const status = result.error === 'rate_limited' ? 429 : 503;
      res.status(status).json({ error: result.error });
      return;
    }
    res.json(result.value);
  });
  router.get('/most-popular', async (_req, res) => {
    const result = await mostPopular();
    if ('error' in result) {
      res.status(result.error === 'rate_limited' ? 429 : 503).json({ error: result.error });
      return;
    }
    res.json(result.value);
  });
  router.get('/stepsheets/:ref', prepareRef, async (_req, res) => {
    const input = res.locals.input;
    if ('exception' in input) throw input.exception;
    if ('error' in input) {
      res.status(400).json({ error: 'Invalid CopperKnob reference' });
      return;
    }
    const result = await findByRef(input.value);
    if ('error' in result) {
      let status = 503;
      if (result.error === 'not_found') status = 404;
      if (result.error === 'rate_limited') status = 429;
      res.status(status).json({ error: result.error });
      return;
    }
    res.json({ data: result.value });
  });
  return router;
}
