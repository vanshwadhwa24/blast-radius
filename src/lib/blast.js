// Blast Radius core. Everything here is plain code: no model is involved,
// so the same issue always gives the same dossier, and every finding has a source link.
import api, { route } from '@forge/api';

const STOP = new Set(['the','and','for','with','from','that','this','into','when','after','before','add','update','fix','make','use','new','are','not','all','via','per','its','our']);

// Turn an Atlassian Document Format (ADF) node into plain text.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  return (node.content || []).map(adfToText).join(node.type === 'paragraph' ? '\n' : ' ');
}

// Pick up to 5 search words from the summary.
export function keywords(summary) {
  const words = (summary || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/);
  const out = [];
  for (const w of words) if (w.length > 3 && !STOP.has(w) && !out.includes(w)) out.push(w);
  return out.slice(0, 5);
}

const esc = (s) => String(s).replace(/["\\]/g, ' ');

async function jira(path, init) {
  const res = await api.asUser().requestJira(route([path]), init);
  if (!res.ok) throw new Error(`Jira ${res.status}`);
  return res.json();
}

async function confluence(path) {
  const res = await api.asUser().requestConfluence(route([path]), { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Confluence ${res.status}`);
  return res.json();
}

// Run one source. A failure never aborts the dossier; it is reported as "incomplete".
async function guarded(name, fn, coverage, fallback) {
  try {
    const value = await fn();
    coverage.push({ source: name, status: 'ok' });
    return value;
  } catch (e) {
    coverage.push({ source: name, status: 'incomplete', reason: String(e.message || e) });
    return fallback;
  }
}

const isIncident = (i) => {
  const t = (i.fields.issuetype && i.fields.issuetype.name || '').toLowerCase();
  const p = (i.fields.priority && i.fields.priority.name || '').toLowerCase();
  return t === 'incident' || t === 'bug' && (p === 'highest' || p === 'high');
};

export async function assess(issueKey) {
  const coverage = [];
  const findings = [];
  const key = String(issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(key)) {
    return { ok: false, error: `"${issueKey}" is not a Jira issue key like ABC-123.` };
  }

  // Source 1: the issue itself.
  let issue;
  try {
    issue = await jira(`/rest/api/3/issue/${key}?fields=summary,description,status,priority,issuetype,components,labels,assignee,reporter,issuelinks,fixVersions,project`);
  } catch (e) {
    return { ok: false, error: `Could not read ${key} (${e.message}). Nothing was assumed.` };
  }
  coverage.push({ source: 'Jira issue', status: 'ok' });
  const site = new URL(issue.self).origin;
  const browse = (k) => `${site}/browse/${k}`;
  const f = issue.fields;
  const components = (f.components || []).map((c) => c.name);
  const labels = f.labels || [];
  const words = keywords(f.summary);

  // Source 2: linked issues that block or relate to this change.
  for (const l of f.issuelinks || []) {
    const other = l.outwardIssue || l.inwardIssue;
    if (!other) continue;
    const dir = l.outwardIssue ? l.type.outward : l.type.inward;
    const done = other.fields.status && other.fields.status.statusCategory && other.fields.status.statusCategory.key === 'done';
    findings.push({
      kind: 'linked',
      points: !done && /block/i.test(dir) ? 15 : 3,
      title: `${key} ${dir} ${other.key}: ${other.fields.summary}`,
      detail: `Status: ${other.fields.status.name}.`,
      url: browse(other.key),
    });
  }

  // Source 3: past incidents and high priority bugs that share a component or label.
  const scope = [];
  if (components.length) scope.push(`component in (${components.map((c) => `"${esc(c)}"`).join(',')})`);
  if (labels.length) scope.push(`labels in (${labels.map((c) => `"${esc(c)}"`).join(',')})`);
  const past = await guarded('Past incidents (Jira search)', async () => {
    if (!scope.length) return [];
    const jql = `project = ${f.project.key} AND key != ${key} AND (${scope.join(' OR ')}) ORDER BY created DESC`;
    const r = await jira('/rest/api/3/search/jql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jql, maxResults: 50, fields: ['summary', 'status', 'priority', 'issuetype', 'components', 'labels', 'assignee', 'reporter', 'created', 'resolutiondate'] }),
    });
    return r.issues || [];
  }, coverage, []);
  const incidents = past.filter(isIncident);
  for (const i of incidents.slice(0, 5)) {
    const shared = (i.fields.components || []).map((c) => c.name).filter((c) => components.includes(c));
    findings.push({
      kind: 'incident',
      points: 20,
      title: `${i.key} (${i.fields.issuetype.name}, ${i.fields.priority ? i.fields.priority.name : 'no priority'}): ${i.fields.summary}`,
      detail: `Shares ${shared.length ? 'component ' + shared.join(', ') : 'a label'} with ${key}. Status: ${i.fields.status.name}.`,
      url: browse(i.key),
    });
  }

  // Source 4: Confluence pages (decisions, runbooks) that mention the same words.
  const pages = await guarded('Confluence decisions (search)', async () => {
    const terms = [...words, ...components.map((c) => c.toLowerCase())].slice(0, 6);
    if (!terms.length) return [];
    const cql = `type = page AND (${terms.map((t) => `text ~ "${esc(t)}"`).join(' OR ')})`;
    const r = await confluence(`/wiki/rest/api/search?cql=${encodeURIComponent(cql)}&limit=12&excerpt=highlight`);
    // Keep only pages that match a component name or at least two distinct terms.
    return (r.results || []).filter((p) => {
      const hay = `${(p.content && p.content.title) || p.title || ''} ${p.excerpt || ''}`.toLowerCase();
      const hit = terms.filter((x) => hay.includes(x));
      return components.some((c) => hay.includes(c.toLowerCase())) || hit.length >= 2;
    });
  }, coverage, []);
  for (const p of pages.slice(0, 4)) {
    const title = (p.content && p.content.title) || p.title;
    const url = `${site}/wiki${(p.content && p.content._links && p.content._links.webui) || p.url || ''}`;
    const excerpt = (p.excerpt || '').replace(/@@@\w+@@@/g, '').replace(/\s+/g, ' ').trim().slice(0, 180);
    const warns = /(do not|don't|must not|never|rollback|deprecated|incident|outage)/i.test(excerpt + ' ' + title);
    findings.push({ kind: 'decision', points: warns ? 8 : 3, title: `Confluence: ${title}`, detail: excerpt, url });
  }

  // Source 5: owners, ranked by how many related past issues each person touched.
  const tally = new Map();
  for (const i of past) {
    for (const [role, u] of [['assignee', i.fields.assignee], ['reporter', i.fields.reporter]]) {
      if (!u) continue;
      const e = tally.get(u.accountId) || { name: u.displayName, n: 0, keys: [] };
      e.n += role === 'assignee' ? 2 : 1;
      if (e.keys.length < 3) e.keys.push(i.key);
      tally.set(u.accountId, e);
    }
  }
  const owners = [...tally.values()].sort((a, b) => b.n - a.n).slice(0, 3)
    .map((o) => ({ name: o.name, score: o.n, evidence: o.keys.map((k) => ({ key: k, url: browse(k) })) }));

  // Score. Each finding carries its own points, so the number can be audited.
  const gaps = [];
  if (!f.assignee) { gaps.push('No assignee on this issue.'); findings.push({ kind: 'gap', points: 10, title: 'No assignee', detail: 'Nobody owns this change yet.', url: browse(key) }); }
  if (!components.length && !labels.length) gaps.push('No component or label, so past incidents could not be matched.');
  const cap = { linked: 30, incident: 60, decision: 15, gap: 10 };
  const used = {};
  let score = 0;
  for (const x of findings) {
    const room = cap[x.kind] - (used[x.kind] || 0);
    const add = Math.max(0, Math.min(x.points, room));
    used[x.kind] = (used[x.kind] || 0) + add;
    score += add;
  }
  score = Math.min(100, score);
  const level = score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';
  const incomplete = coverage.filter((c) => c.status !== 'ok');

  return {
    ok: true,
    issue: { key, summary: f.summary, url: browse(key), status: f.status.name, components, labels },
    level, score, findings, owners, gaps, coverage,
    complete: incomplete.length === 0,
    note: incomplete.length ? `Incomplete: ${incomplete.map((c) => c.source).join(', ')} could not be read. Treat the level as a floor.` : 'All sources were read.',
  };
}

// Plain-text rendering for the Rovo action and MCP tool.
export function toText(d) {
  if (!d.ok) return d.error;
  const L = [`Blast radius for ${d.issue.key} (${d.issue.summary}): ${d.level}, score ${d.score}/100.`, d.note];
  d.findings.forEach((x, n) => L.push(`${n + 1}. [${x.kind}] ${x.title}${x.detail ? ' - ' + x.detail : ''} (${x.url})`));
  if (d.owners.length) L.push('Likely owners: ' + d.owners.map((o) => `${o.name} (${o.evidence.map((e) => e.key).join(', ')})`).join('; '));
  d.gaps.forEach((g) => L.push('Gap: ' + g));
  return L.join('\n');
}

// Build an ADF comment so the dossier can be posted on the issue.
export function toAdfComment(d) {
  const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
  const item = (x) => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [
      { type: 'text', text: `${x.title} ` },
      { type: 'text', text: '(source)', marks: [{ type: 'link', attrs: { href: x.url } }] },
    ] }],
  });
  return {
    type: 'doc', version: 1,
    content: [
      p(`Blast Radius: ${d.level} (${d.score}/100). ${d.note}`),
      { type: 'bulletList', content: d.findings.slice(0, 12).map(item) },
      p(d.owners.length ? 'Likely owners: ' + d.owners.map((o) => o.name).join(', ') : 'No owners could be inferred.'),
    ],
  };
}

export async function postComment(issueKey, dossier) {
  return jira(`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ body: toAdfComment(dossier) }),
  });
}
