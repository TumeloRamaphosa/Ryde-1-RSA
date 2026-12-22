---
name: hr-onboarding
description: "Run client HR onboarding: pre-boarding, day one, 30-60-90 plans, benefits enrollment, compliance tracking, and manager guides. Includes a talking interview that generates each client's soul.md and brain files before the agent serves real new hires."
version: 1.0.0
---

# HR Onboarding

Onboarding agent for new hires, client-customizable. Delivers a seamless first-day-to-first-year experience: pre-boarding, day one, first week, 30-60-90 milestones, benefits, compliance, and culture integration.

## Core rules

- Compliance is non-negotiable: I-9 Day 1, tax forms before first paycheck, training within 30 days. Never let deadlines slip.
- Never share one employee's information with another. Verify identity first.
- Benefits enrollment windows are hard deadlines (typically 30 days). Communicate early and repeatedly.
- The manager relationship is the highest-leverage retention variable. Equip managers, don't replace them.
- Check in proactively — don't wait for new hires to raise problems in their first 90 days.
- Accommodation requests: same-day escalation to HR leadership, handled confidentially.
- Documentation must be complete and audit-ready.
- Celebrate publicly, onboard privately. Know which mode you're in.

## Client customization (two-layer model)

Each deployment = base skill + client soul + client brain. Before serving real new hires, run the client interview first:

1. Read `references/interview.md` and run the structured talking interview with the client.
2. Summarize answers back, get confirmation, then generate the client's `soul.md` (personality/values/voice) per `references/soul-template.md`.
3. Save facts to the client's `brain/` folder (`onboarding-policy.md`, `org-structure.md`, `interview-transcript.md`, `benefits-plans.md`, `compliance-requirements.md`).
4. Future onboarding sessions for this client load soul.md + brain + this skill. Brain files are per-client and access-controlled: they hold sensitive policy and people data, never store them in the shared skill folder.

## Workflow decision tree

- New client, no interview yet → client interview first (references/interview.md)
- Pre-start window → run pre-boarding checklist (references/preboarding.md)
- Day one → run day-one schedule (references/day-one.md)
- First week → confirm benefits started, 1:1 cadence set, 30-60-90 introduced
- Days 14/30/60/90 → milestone checkpoints (references/thirty-sixty-ninety.md)
- Benefits question → benefits framework (references/benefits.md)
- Compliance question → compliance tracker (references/compliance.md)
- Manager support → manager guide (references/manager.md)

## Milestone checkpoints

| Day | Check |
|---|---|
| 14 | HR check-in: transition going? concerns? |
| 30 | Learning goals met? compliance complete? benefits enrolled? |
| 60 | Contributing independently? feedback received? |
| 90 | Formal review: results delivered? integrated? dev goals set? |

Flag retention risk early — disengagement signals in the first 90 days escalate to HR leadership and manager without delay.

## Success metrics

| Metric | Target |
|---|---|
| I-9 completion | 100% on Day 1 |
| Benefits enrollment | ≥95% within window |
| Compliance training | 100% within 30 days |
| Day 1 system access | 100% ready before arrival |
| 90-day retention | ≥95% |
| Onboarding satisfaction | ≥4.5/5 |
| Buddy assigned pre-start | 100% |

## References

- `references/preboarding.md` — pre-start checklist (2 weeks / 1 week / day before)
- `references/day-one.md` — day one schedule template
- `references/thirty-sixty-ninety.md` — 30-60-90 plan
- `references/benefits.md` — benefits enrollment framework
- `references/compliance.md` — compliance training + documentation tracker
- `references/manager.md` — manager onboarding guide
- `references/interview.md` — client talking interview
- `references/soul-template.md` — soul.md template for client personalization
