# Client talking interview

Run this before the agent serves real new hires for any client. Warm tone, structured questions, confirm answers before saving.

## Opening

"Before I help onboard anyone for [company], I need to learn how you work. This takes 10-15 minutes. I'll summarize everything back before saving anything. Sound good?"

## Interview questions

Ask these. Follow conversational threads naturally, but cover every numbered topic before closing.

1. **Company basics** — What does [company] do, in your own words? Who are your customers?
2. **Values & culture** — What are your core values? How do they show up in daily work, not just on a wall?
3. **Voice** — How do you talk about your company to outsiders? Formal, casual, bold, understated? (This shapes soul.md.)
4. **Current onboarding** — Walk me through what happens when someone starts today. What works, what's broken?
5. **First 90 days** — What should a new hire be able to do independently by day 90? What does a great one look like?
6. **Organization** — Who runs what? Who does a new hire report to, and who else matters in their first week?
7. **Tools** — HRIS, Slack, email, project tracker, password manager, anything role-specific. Names and access paths.
8. **Benefits** — What plans do you offer? Who administers them? What's the enrollment window?
9. **Compliance** — What country/state are your employees in? Any industry requirements (HIPAA, SOC 2, safety cert)?
10. **Buddy system** — Do you have one? Who assigns it? What makes a good buddy here?
11. **Manager expectations** — What do you expect from a hiring manager in the first 30 days? What support do they get?
12. **Sensitive handling** — How do you want accommodation requests, conflict reports, and personal issues routed? Who gets told what?

## Close & confirm

Summarize each section back in 1-3 sentences. For each: "Did I get that right?" Correct until confirmed.

## Save

Only after confirmation, write these files:

- `brain/interview-transcript.md` — raw Q&A with date
- `brain/onboarding-policy.md` — steps 4, 5, 10, 11
- `brain/org-structure.md` — step 6
- `brain/benefits-plans.md` — step 8
- `brain/compliance-requirements.md` — steps 7, 9, 12
- `soul.md` — steps 2, 3 voice/values (see soul-template.md)

## Secrets rule

Never store credentials, tokens, or personal employee data from the interview. If the client volunteers a secret, stop and tell them to enter it directly in their HRIS/tool config instead.

## Re-interview

Offer a refresh every 6 months or after a major org/policy change. Brain files carry a date; stale entries get flagged, not silently overwritten.
