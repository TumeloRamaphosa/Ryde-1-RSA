# CashClaw global contract intake — DenchClaw CRM

Research snapshot: 30 December 2026. Proposed workflow, not a deployed service. The repository is public: only public job URLs and non-sensitive metadata belong here; keep identities, client messages, credentials, proposals, costs and production records in the private CRM.

## Initial opportunity queue

Search results from Upwork and Freelancer were available on the research date. Recheck each listing manually for open status, eligibility, client history, scope, budget and AI permissions before drafting. Fixed budgets are advertised gross values, not earned income. A null budget in the JSON means not retrieved, not zero.

| Agent role | Candidate | Advertised USD | Priority |
| --- | --- | ---: | --- |
| CC-01 | [Logistics and supply chain AI automation](https://www.upwork.com/freelance-jobs/apply/Automation-Engineer-for-Logistics-Supply-Chain-Agents-n8n-Python-API-Integration_~022133799469354528022/) (Upwork) | $4,500 | P1 |
| CC-02 | [AI accounting/document integration](https://www.upwork.com/freelance-jobs/apply/Automation-Agents-Specialist-Accounting-Auditing-and-Document-Management-Integration_~022137575696888859516/) (Upwork) | $1,000 | P2 |
| CC-03 | [CRM lead qualification and AI agent](https://www.upwork.com/freelance-jobs/apply/Automation-Developer-for-n8n-Workflows-and-Agent_~022130328533037050124/) (Upwork) | $1,500 | P2 |
| CC-04 | [Customer-service and invoice automation](https://www.upwork.com/en-us/freelance-jobs/apply/Automation-expert-needed_~022137085596174776254/) (Upwork) | $300 | P1 |
| CC-05 | [n8n quote request agent](https://www.upwork.com/freelance-jobs/apply/Automation-Expert-Build-Quote-Request-Agent-n8n_~022135653352576658245/) (Upwork) | Not retrieved | P1 |
| CC-06 | [AI agent developer](https://www.upwork.com/freelance-jobs/apply/Agent-Developer-Wanted_~022137452456641539871/) (Upwork) | Not retrieved | P1 |
| CC-07 | [Shopify store operations automation](https://www.upwork.com/freelance-jobs/apply/Automation-Developer-for-Shopify-Store-Operations_~022128227355313888209/) (Upwork) | $100 | P3 |
| CC-08 | [AI workflow with n8n](https://www.my.freelancer.com/projects/ai-automation/automated-workflow-with) (Freelancer) | Not retrieved | P1 |
| CC-09 | [Python business automation system](https://www.freelancer.com/projects/ai-automation/build-automation-system-with-python) (Freelancer) | Not retrieved | P2 |
| CC-10 | [E-commerce chatbot and Python API](https://www.freelancer.com/projects/ai-chatbot/chatbot-python-dev-for-commerce) (Freelancer) | Not retrieved | P2 |

Five listings with a known fixed price total **$7,400** in advertised budgets, before platform fees, inference, labor, tax and other costs. No contracts awarded. P1 = research first, P2 = scope/check recency, P3 = avoid unless scope fits cost. A single founder should begin with one or two paid pilots, not promise ten concurrent clients.

## Marketplace channels
- [Upwork](https://www.upwork.com/freelance-jobs/): human-owned account, agency profile if appropriate. [Agency setup](https://support.upwork.com/hc/en-us/articles/211067598-How-to-create-an-agency), [authentic representation](https://support.upwork.com/hc/en-us/articles/18513114070419-Represent-yourself-authentically), [automation rules](https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly).
- [Freelancer](https://www.freelancer.com/jobs/): human-reviewed fixed-scope opportunities, check platform terms and permitted access.
- [Contra](https://contra.com/features/find-freelance-jobs): portfolio and remote contracts.
- [PeoplePerHour](https://www.peopleperhour.com/freelance-jobs/artificial-intelligence/artificial-intelligence-integration): API/AI integration projects.
- Fiverr: build service packages, not fake freelancer profiles; verify its current AI and automation rules before publishing.

## Operating model

One accountable human Studio/Studex operator, ten internal CashClaw logical workers. Role assignments above are proposed, not registered agents. DenchClaw owns the private sales pipeline; Ryoku/Station can show sanitized status; Paperclip can coordinate internal assignments. No automatic platform actions. Upwork prohibits unsanctioned bots, scraping, or automation; use manual collection or approved API with appropriate scopes. Do not share marketplace account login, impersonate humans, circumvent limits, spam, fabricate portfolio/testimonials or submit unsolicited proposals automatically. Confirm client consent and platform terms before sending client data to any AI or external service. No billing artificial agent hours as human work. Founder signs off on proposals, contracts, costs, external messages, live deployment, and delivery. Payment stays within applicable marketplace rules.

## CRM: DenchClaw

Upstream: https://github.com/DenchHQ/DenchClaw (MIT; README documents Node 22+, local web UI default 3100, separate OpenClaw gateway profile dench default 19001 and workspace ~/.openclaw-dench/workspace). Upstream repository description points users toward dench.com; confirm current package and licensing/terms, inspect installer and pin reviewed versions before bootstrapping. No live CRM installation or integration tested here.

Suggested deployment:
- Primary: **one GCP VM** (or one Orgo VM if already available and approved) for persistent CRM, private database/workspace, job queue and background workers. Choose exactly one cloud writer to avoid duplicated tasks; verify available CPU/RAM/disk and budget first.
- Secondary: **Lenovo Legion Go** for local operator console and development/canary CashClaw workers. Access the cloud CRM over Tailscale with authenticated restricted access. Optional local DenchClaw staging instance uses isolated synthetic data; not a second live CRM writer.
- Run a separately scoped OpenClaw profile, avoid touching the existing gateway. Check ports before install; never kill unrelated processes. The supported bootstrap command in upstream README is `npx denchclaw@latest bootstrap`; for actual rollout review/pin a version, use a dedicated non-root account, follow the setup wizard and configure secrets through a private environment/secret store. Default gateway 19001 and web 3100 should not be exposed to public internet. The README also describes daemonless mode for containers.
- Cloud and Lenovo need explicit device authorization, verified node identity, backups/restore drill, and secrets kept out of Git. Local UI and gateway health, Tailscale ACLs, authentication and persistence must be checked with synthetic records before importing any client data.

### Proposed integration contract (not a verified DenchClaw API)

```
Human/approved source -> opportunity intake -> normalized queue
 -> DenchClaw private CRM -> CashClaw assignment/draft -> owner approval
 -> human submits via marketplace -> contract -> build/test/review -> delivery
 -> private CRM outcome -> redacted Ryoku status
```

CRM objects proposed: Opportunity (stable platform + source URL key, budget, scope, checked date, stage, assignee, next action), Contact (authorized data only), Proposal (draft, approval record), Contract (scope, milestone, payment status), Delivery (artifact refs, tests, acceptance), AgentRun (agent ID, cost, status, errors). Import the accompanying JSON using a verified supported import mechanism or manual entry; no assumed endpoint. Deduplicate before import, validate records, keep unknown values null, maintain audit log, limit scopes and prevent duplicate sends.

Pipeline: discovered_unverified -> qualified -> proposal_draft -> pending_owner_approval -> submitted_by_human -> interview -> contract_approved -> delivery -> accepted -> paid. Rejected/expired/blocked are separate terminal or hold states. Agents may draft and test only within authorized scope. Approval records should identify exact action, approved revision, approver, timestamp and scope; fail closed when missing.

## Rollout checklist
- [ ] Founder selects primary existing GCP or Orgo VM and Lenovo access method.
- [ ] Verify device access and permissions; inventory existing OpenClaw and DenchClaw profiles.
- [ ] Review package/version, port conflicts, secret requirements and install on primary; configure private access from Lenovo.
- [ ] Verify authenticated CRM, restart recovery, backup and restore using synthetic opportunity.
- [ ] Confirm supported CRM import interface; import the ten public source records only after recheck and deduplication.
- [ ] Register ten logical workers with permitted tools, budgets and independent QA; start with one or two pilot scopes.
- [ ] Draft first three proposals for owner review, never auto-submit.
- [ ] Add redacted pipeline counts to command center via reviewed connector, not customer details.
- [ ] Track opportunities reviewed, qualified, owner-approved proposals, contracts, gross revenue, actual cost and paid invoices separately.

No credentials, live customer records, marketplace actions, runtime deployment or CRM API calls are included in this change.
