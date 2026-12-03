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

// Shows what a dossier looks like on a site with no incident history yet. Static sample, reads nothing.
resolver.define('sample', async () => {
  const u = 'https://github.com/vanshwadhwa24/blast-radius/blob/main/JUDGES.md';
  return {
    ok: true, sample: true, complete: true, level: 'HIGH', score: 78,
    note: 'SAMPLE DATA. This is an example, not read from your site.',
    findings: [
      { kind: 'Incident', title: 'SAMPLE-5 Orders table lock caused checkout timeouts (resolved)', url: u, detail: 'Same component: orders-db' },
      { kind: 'Incident', title: 'SAMPLE-2 Migration rolled back after replica lag (resolved)', url: u, detail: 'Same label: migration' },
      { kind: 'Confluence', title: 'Runbook: orders-db schema migrations', url: u, detail: 'Matches component orders-db' },
      { kind: 'Confluence', title: 'ADR-12: online migrations only', url: u, detail: 'Matches 2 terms' },
    ],
    owners: [{ name: 'Sample Owner', evidence: [{ key: 'SAMPLE-5', url: u }, { key: 'SAMPLE-2', url: u }] }],
    gaps: [],
  };
});

export const handler = resolver.getDefinitions();
