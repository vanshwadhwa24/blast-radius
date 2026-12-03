# Judge setup guide

A demo site is ready at https://vansh-wadhwa-demo.atlassian.net with the app installed, a Jira project `PAY` (Payments Platform) and a Confluence space `ENG`.

## Try it on the demo data
- Open `PAY-7` (orders table migration). Expected: HIGH, linked to past incident PAY-5, with ADR and runbook citations.
- Open `PAY-9` (README change). Expected: LOW.
- Open `PAY-8` (batch refunds, unassigned). The panel flags the missing owner.
- If the panel is not on the issue view, use the gear button on the issue layout and enable "Blast Radius".
- Rovo: ask "What is the blast radius of PAY-6?" in Rovo chat.

## Install on your own site
Use the installation link in the Devpost submission, or `forge install` after `forge deploy`. The app needs Jira and Confluence on the same site. It reads data and writes only when you click "Post dossier to issue".
