import { assess, toText } from './lib/blast';

export { handler } from './resolvers';

// Rovo action and MCP tool: assess the blast radius.
export async function assessAction(payload) {
  const key = payload.issueKey || (payload.context && payload.context.jira && payload.context.jira.issueKey);
  return toText(await assess(key));
}

// Rovo action and MCP tool: who owns this area.
export async function ownersAction(payload) {
  const key = payload.issueKey || (payload.context && payload.context.jira && payload.context.jira.issueKey);
  const d = await assess(key);
  if (!d.ok) return d.error;
  if (!d.owners.length) return `No owners could be inferred for ${d.issue.key}. ${d.note}`;
  return d.owners.map((o) => `${o.name}: ${o.evidence.map((e) => `${e.key} ${e.url}`).join(', ')}`).join('\n') + `\n${d.note}`;
}
