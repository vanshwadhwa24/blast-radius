# Blast Radius

Before a change ships, Blast Radius tells you what it can break. It walks from a Jira issue to linked issues, past incidents on the same components, related Confluence decisions and runbooks, and the people who usually work in that area. It returns a risk level and every finding links to its source. It also says which sources it could not read, so a quiet result is never a silent failure.

Built on Atlassian Forge for Codegeist 2026.

## Three ways to use it

1. **Jira issue panel.** Open any issue, then Blast Radius. You get a score (LOW, MEDIUM, HIGH out of 100), the evidence, and a button to post the dossier to the issue as a comment.
2. **Rovo agent.** In Rovo chat, ask "What is the blast radius of PAY-7?" or "Who owns the area touched by PAY-7?".
3. **Rovo MCP tools (`rovo:mcp`).** Coding agents such as Claude Code or Cursor can call `assess-blast-radius` and `find-owners` before they edit code.

## How the score works

The score is deterministic, not a language model guess, so the same issue gives the same answer. Signals: resolved Highest/High bugs sharing components or labels, explicit issue links, Confluence pages that match the issue (decisions, runbooks, policies), blocking links, and missing owners. Each signal has a cap so one noisy source cannot dominate. The code is in `src/lib/blast.js`.

## Install and try it

See [JUDGES.md](JUDGES.md).

## Develop

```
npm install
forge login
forge register
forge deploy -e development
forge install -e development
```

Scopes: `read:jira-work`, `write:jira-work` (only to post the dossier comment on click), `search:confluence`, `read:confluence-content.summary`, `read:page:confluence`.
