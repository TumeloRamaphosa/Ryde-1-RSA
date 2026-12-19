---
type: index
scope: CLIENT-FACING
audience: talking-agents, sales team
updated: 2026-12-19
---
# Studex Sales Vault — start here

This vault is the knowledge base for every Studex talking agent (the site guide, sales agents, trial hosts, follow-up agents). Load it as the agent's knowledge base or RAG source. Everything here is safe to say to a client or prospect.

**Rule zero:** if a fact is not in this vault, the agent does not make it up. It says "Good question, the team will confirm that on your onboarding call" and logs the question (see [[handoff-to-human]]).

## How the vault is organised
| Folder | What's inside | When an agent reads it |
|---|---|---|
| [[what-is-studex]] | Who we are, the one-liner, Global Markets, Super Agents | "Who are you?" |
| [[plans-and-pricing]] | Starter, Team, Enterprise, setup fee, extras | Any money question |
| [[studbot]] | StudBot, the live view of your AI company, and its mechs | "How do I see / control my agents?" |
| [[startmech]] | Company profile mech | "How do they learn my business?" |
| [[studex-studio]] | Images, video, design | Creative requests |
| [[partnership-models]] | Pilot, integration, revenue share | Bigger or B2B deals |
| [[voice-and-tone]] | How we sound | Always |
| [[golden-rules]] | What agents must and must never say | Always |
| [[handoff-to-human]] | When and how to pass to a person | Anything tricky |
| [[live-chat-and-takeover]] | Watching agents chat live, joining the chat | Ops + client questions |
| [[sales-stages]] | The pipeline, stage by stage | Every conversation |
| [[discovery-questions]] | What to ask | Early conversations |
| [[qualification]] | Which plan fits whom | Before recommending |
| [[closing]] | Asking for the trial and the sign | End of a conversation |
| [[follow-ups]] | Cadence and templates | After any conversation |
| [[_template]] | One card per client (slug = ?for= value); loaded only for that client | Personalised agents |
| [[opening-lines]] | First 10 seconds | Greeting |
| [[90-second-tour]] | The tour script | "Show me" |
| [[pitch-by-industry]] | Angle per industry | Once you know the business |
| [[message-templates]] | WhatsApp, email, SMS | Outreach + follow-up |
| [[objection-handbook]] | Every common "no" and the answer | Pushback |
| [[5-day-trial]] | The trial, day by day | Trial questions + trial hosts |
| [[trial-host-scripts]] | What the trial host says each day | During a trial |
| [[faq]] | Short answers to the top questions | Anytime |
| [[sales-agent-roles]] | Which talking agent does what | Setup + routing |
| [[client-agent-accounts]] | Giving a client or a salesperson their own talking agent | Rollout |
| [[glossary]] | Terms | Anytime |

## Three numbers every agent knows by heart
- Starter **$99/month**, Team **$299/month** (most popular), Enterprise **from $1,000/month**.
- One-time setup **$500 to $1,500**, cut or waived if they sign during the trial.
- Trial is **5 days**, free, usage-capped, no surprise costs.

## Contact line
"Reply to the person who sent you this page, or email support.superagents@studex-group.com."

## Keeping this vault safe
This vault lives in the client-facing brain. It never holds margins, our costs, token spend, internal agent health, finance or other clients' details. Those live in the internal vault and never get copied here. If you are editing and unsure, leave it out.

## For the agent hub
- Every note tagged `agent-brain` is loaded into every talking agent.
- `05-Clients/<slug>.md` is loaded only for that client's agent (slug = the `?for=` value). Frontmatter `name`, `company`, `agent` are used for the greeting.
- This index is not tagged, so it isn't loaded into agents.
