# Company brain

One folder for the company, one per department, one Markdown file per job. Every agent reads the brain before
it does anything, so you teach a job once and every agent knows it. The same layout is what we set up for each
client: copy this folder into their vault and fill it with them.

```
brain/
  company/                 who we are: offer.md, customers.md, voice.md
  departments/
    sales/jobs/            follow-ups.md, proposals.md, discovery-call.md
    deals/jobs/            closing.md, objections.md
    customer/jobs/         support-chat.md, handoff.md
    operations/jobs/       onboarding.md, scheduling.md
    marketing/jobs/        content.md
    intelligence/jobs/     company-research.md
    finance/jobs/          invoicing.md   (internal: never loaded by client-facing agents)
    back-office/jobs/      records.md     (internal)
  _templates/job.md
  value-jobs.mjs           ranks every job by hours a week x cost per hour -> VALUE.md
```

## Writing a job file
Ask the person who does the job to walk you through **the last time they did it**, not the manager.
Fill `_templates/job.md`: job, who does it, how often, what starts it, the steps, who signs off.
Put `hours_per_week` and `cost_per_hour` in the front matter. They stay out of anything an agent says
(the hub only reads the body), and `value-jobs.mjs` uses them to pick what to automate first.

## Who reads what
- Client-facing agents (the call centre hub) read `company/` and the departments in `BRAIN_DEPARTMENTS`
  (default `sales,deals,customer`), and only notes tagged `agent-brain`.
- `finance/` and `back-office/` are for internal agents only. Real numbers for Studex itself belong in
  Gareth- Intenal, not here. The numbers in these files are examples.

## Value every job, build the top one first
```
node value-jobs.mjs            # writes VALUE.md, ranked by hours x cost
```
