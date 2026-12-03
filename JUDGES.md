# Judge setup guide

Demo video: https://youtu.be/P0ZLgUeNjaY

## Best way to try it: the Rovo demo site
https://one-atlas-mnok.atlassian.net (Atlassian demo site with Rovo, active until 2027-03-03). The app is installed on Jira and Confluence. Jira project `BLAST` (Payments Platform) holds 10 issues, and Confluence space `ENG` holds the runbooks and ADRs.

- Open `BLAST-7`: expected HIGH risk, linked to past incidents, with owners and Confluence citations. If the panel is not on the issue view, use the gear button on the issue layout and enable "Blast Radius".
- Rovo chat: click "Ask Rovo", open the agent dropdown, search "Blast" and pick the Blast Radius agent. Ask "What is the blast radius of BLAST-7?" or "Is it safe to ship BLAST-9?" (expected LOW, and it reports that the issue has no component or label).
- The app also exposes a `rovo:mcp` server with the tools `assess-blast-radius` and `find-owners`.

## Alternative site
https://vansh-wadhwa-demo.atlassian.net has the same app with project `PAY` (PAY-7 HIGH, PAY-9 LOW). Free Atlassian sites do not include Rovo chat, so use the demo site above for the agent.

## Install on your own site
Use the installation link in the Devpost submission. The app needs Jira and Confluence on the same site. It reads data and writes only when you click "Post dossier to issue".
