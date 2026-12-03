import Resolver from '@forge/resolver';
import { assess, postComment } from '../lib/blast';

const resolver = new Resolver();

// Called by the issue panel.
resolver.define('assess', async (req) => assess(req.payload.issueKey));

// Called when the user clicks "Post dossier to issue".
resolver.define('postComment', async (req) => {
  const d = await assess(req.payload.issueKey);
  if (!d.ok) return d;
  await postComment(d.issue.key, d);
  return { ok: true };
});

export const handler = resolver.getDefinitions();
