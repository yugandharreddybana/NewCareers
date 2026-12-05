---
name: tailor-resume
description: Generate an ATS-optimized, Ireland-market CV tailored to a specific evaluated job posting. Produces a clean single-column HTML CV designed for browser preview and PDF export. Use when the user wants to tailor, create, update, or regenerate a CV for a specific role or the latest evaluation.
argument-hint: "<company name | role name | latest evaluation>"
user-invocable: true
allowed-tools:
 - Read
 - Write
 - Glob
---


## Punctuation constraint
Never use em dashes (Unicode U+2014) or en dashes (Unicode U+2013) anywhere in your response. Use standard commas, periods, parentheses, colons, or standard hyphens (`-`) instead.

# Tailor CV

Generate a job-specific, ATS-optimized CV from the candidate's profile, CV, and target job description.

This skill is for the **Irish market by default**. It produces ATS-safe, truthful CV section rewrites tightly aligned to the target job description.

## Core Principles

- Optimize for **ATS readability and recruiter clarity**, not visual novelty.
- Tailor aggressively, but never fabricate experience, tools, achievements, certifications, or metrics.
- Use exact job-description language where supported by evidence.
- Build the CV for the **specific role**, not as a generic master resume.
- Prefer single-column, standard-heading, parse-safe structure over decorative design.

## Step 1: Extract ATS Target Signals

From the evaluation + JD, extract **15-20 high-signal ATS keywords and filters**. Build a ranked internal list before writing any CV content.

### Include

- Exact phrases from **Required / Minimum / Must-Have Qualifications**
- Exact target title and seniority language
- Repeated hard skills across title, summary, requirements, and responsibilities
- Tools, platforms, frameworks, and ecosystems explicitly named in the JD
- Certifications, licenses, and credentials named in the JD
- Methodologies and operating models explicitly named in the JD
- Action-verb responsibility phrases that define scope and level
- Experience thresholds and domain requirements
- Preferred / nice-to-have items as lower-priority terms
- Location, work authorization, and work mode when explicitly stated
- Acronym + expanded form where both appear

### Prioritization

Build a three-tier list:

- **Tier 1**: title terms, top Required bullets, repeated hard skills, required certs, core tools
- **Tier 2**: major responsibility terms, realistic preferred skills, domain keywords, key methodologies
- **Tier 3**: bonus tools and nice-to-haves mentioned once

### Exclude or de-prioritize

- Generic soft skills unless strongly emphasized or role-critical
- Company culture slogans
- Vague adjectives with no screening value
- Keywords unsupported by candidate evidence

### Internal validation

Before writing the CV:
- Ensure all critical Required Qualifications the candidate genuinely meets are represented in the target keyword set.
- Ensure the final keyword list is role-specific rather than generic.
- Prefer exact JD phrasing over synonyms for critical terms.

## Step 2: Detect Language & Irish Locale

This skill defaults to the **Irish market**.

### Locale rules

- Assume the role targets Ireland unless the JD explicitly says otherwise.
- Use **A4** conventions for Irish-market applications.
- Use **CV** terminology, not “resume”, in user-facing outputs where appropriate.
- CV language must match the job description language exactly.
- Default to English unless the JD is primarily in Irish or another language.
- If the JD is multilingual, use the dominant hiring language from the qualifications, responsibilities, and application instructions.
- Do not switch to US conventions solely because the employer is US-headquartered.
- Use Irish-market expectations: reverse chronological structure, clean ATS-safe formatting, concise length.
- Use Irish/EU eligibility and location language when supported by profile data or explicitly relevant to the role.

### ATS-safe formatting defaults

- Single-column only
- Standard section headings only
- No tables
- No columns
- No text boxes
- No icons, graphics, or images
- No headers/footers in printable content
- No decorative elements that may interfere with parsing

## Step 3: Build CV Content

Using the evaluation’s **Block E (Tailoring Plan)** as the governing edit plan, rebuild each CV section from profile data.

Every major edit must map back to a real JD requirement, keyword, tool, credential, or responsibility signal.

### Global CV construction rules

- Build the CV in this order:
  1. Contact Information
  2. Professional Summary
  3. Skills
  4. Experience
  5. Education
  6. Certifications
  7. Projects
- Omit empty sections rather than rendering placeholders.
- Use only information supported by `profile.yml`, `resume.md`, and the evaluation.
- Tailor section emphasis to the target role.
- Keep the top third of the CV focused on the strongest JD match signals.
- Use exact JD terminology where truthful and defensible.
- Keywords must appear naturally in evidence-based content, not as stuffing.
- Final CV target length: typically 1-2 A4 pages for the Irish market.

### Contact Information

Include:
- Full name
- Email
- Phone
- Location
- LinkedIn and/or portfolio/GitHub if available and relevant

Rules:
- Keep it simple, single-line or compact stacked format.
- Do not include photo, date of birth, marital status, or other unnecessary personal data.
- Include work authorization only if relevant to the target role or explicitly useful.

### Professional Summary

Write **exactly three sentences** following `references/professional-summary-contract.md`. Each sentence maps to one element in this order (do not merge, skip, or reorder):

1. **Who you are:** Open with the candidate’s core professional identity and total relevant years of experience, aligning the wording with the target role title where truthful (for example, “Senior Full Stack Engineer with 6+ years…”).
2. **Key skills / expertise:** Naturally integrate 3-5 of the highest-priority JD hard skills, frameworks, or domain keywords supported by CV evidence.
3. **Value you bring:** State the concrete value the candidate brings to this specific company and role, linking skills to measurable delivery, impact, and forward-looking fit.

Rules:
- Do not use generic filler such as “hardworking”, “motivated”, or “results-driven”, or banned AI clichés (“leveraged”, “spearheaded”, “synergies”, “passionate about”, “team player”).
- Do not include any claim that cannot be supported by evidence in the CV.
- Keep the summary to **exactly three sentences**, credible, and tightly tailored to the target JD.


### Skills

Build a role-prioritized skills section.

Requirements:
- List the most important JD-aligned skills first.
- Prioritize exact terms from the JD where supported by evidence.
- Group by category if the list is long, for example:
 - Languages
 - Frameworks
 - Cloud / DevOps
 - Data / AI
 - Methodologies
 - Tools
- Include both acronym and full form where useful, e.g.:
 - Continuous Integration / Continuous Delivery (CI/CD)
 - Application Programming Interface (API)

Rules:
- Only include skills the candidate can credibly defend.
- Avoid bloated or low-signal skill lists.
- Prefer explicit nouns over vague phrases.

### Experience

Render the Work Experience section in reverse chronological order (most recent role first).

Role header
For each role, show on one line:

 - Company name
 - Job title
 - Location (for example, Dublin, Ireland)
 - Dates in a consistent Mon YYYY - Mon YYYY or Mon YYYY - Present format

Bullet structure (AI = Action + Impact + Value)
For each role, write 3-5 bullets that follow the AI+V pattern and are ordered by relevance to this JD:

 - Role & scope (context line, optional):
      -Briefly state what the role is and the main area of responsibility (for example, “Lead full stack engineer owning end-to-end delivery of customer-facing web features”).

 - Actions (A):
 - What you did, steps you took, tools/skills/technologies you used, and the scope you owned (for example, designed, implemented, led, automated, mentored).

 - Impact (I):
 - The result of those actions, with measurable or clearly observable outcomes where possible (for example, reduced incidents, improved performance, accelerated delivery, increased revenue, enhanced reliability).

 - Value (V):
 - How that impact benefited the team, department, product, or company (for example, “improving customer satisfaction”, “supporting revenue growth”, “enabling faster releases”).

Use this combined pattern for each bullet:

Action Verb + Role/Scope + Tool/Skill/Domain + Quantified Impact + Value to team/company

For example:

- “Led end-to-end delivery of a React/Node.js microservice migration, reducing page-load times by 35% and improving customer retention on key journeys.”

- “Automated CI/CD pipelines in GitHub Actions and AWS, cutting deployment time from weekly to daily and enabling faster release cycles for the product team.”

Requirements for each role

 - Show Company, Title, Location (if useful), and Dates in a consistent format.

 - Include 3-5 bullets per role, each written in the AI+V pattern.

 - Order bullets by relevance to the target JD, not by the original chronological order of tasks.

 - Ensure every bullet contains:

 - A clear Action (what you did).

 - A clear Impact (what changed because you did it).

 - The explicit Value to the business, team, or customer.

 - Tools/skills/domains that match the JD where truthful.

Rules

 - Mirror critical JD wording for skills and responsibilities when accurate (for example, use “project management” if the JD uses that term).

 - Use numbers and measurable outcomes wherever possible (percentages, time saved, throughput, users, revenue, incidents, MTTR, etc.).

 - Prioritize JD-aligned achievements: place bullets that satisfy must-have requirements or top keywords at the top of each role.

 - Remove or demote irrelevant bullets that do not strengthen this application, even if they are impressive.

 - Do not invent metrics, tools, systems, leadership scope, or ownership claims the candidate cannot defend.

 - When the candidate lacks direct experience for a requirement, use the closest truthful adjacent evidence and keep the wording accurate (do not pretend to have done something they have not).

 - Keep bullets concise, specific, and outcome-focused; avoid vague descriptions of responsibilities without impact.


### Education

Include:
- Degree
- Institution
- Year or expected completion year
- Relevant Coursework


Rules:
- Keep concise for experienced candidates.
- Use the relevant coursework line only when it materially strengthens JD fit; otherwise omit it.
- Include coursework, thesis, honors, or awards only if:
 - the candidate is a recent graduate, or
 - the item materially strengthens fit for this role

### Certifications

Include only if applicable.

Requirements:
- Use exact official certification names
- Include issuing body, status, or jurisdiction when relevant
- Mark “In Progress” clearly if not yet completed

Rules:
- Prioritize certifications explicitly named in the JD
- Do not imply a certification is complete if it is only planned or in progress

### Projects

Include only when relevant and valuable for the target role.

Use especially for:
- software engineering
- AI / ML / LLM roles
- product-focused technical roles
- transition cases where projects help cover missing but relevant experience

For each included project:
- Project name
- One-line context or purpose
- Tools / stack
- Link if available
- 1-2 bullets with concrete relevance or measurable outcome

Rules:
- Include projects only if they strengthen role fit
- Do not overload the CV with side projects that dilute the target narrative

## Final Validation Checklist

Before finishing, verify all of the following:

- The CV language matches the JD language
- The CV is tailored to the specific role, not generic
- Tier-1 JD keywords are reflected naturally across Summary, Skills, and Experience
- Professional Summary is exactly three sentences (Who you are / Key skills / Value you bring)
- Every role preserves real employers, titles, and dates, with 3-5 AI+V bullets ordered by JD relevance
- All claims and metrics are truthful and supported by source data
- Standard ATS-safe headings are used (no tables, columns, icons, headers, or footers)
- Empty sections are omitted cleanly

## Never Do

- Never fabricate experience, metrics, tools, responsibilities, or credentials
- Never force a keyword if the candidate cannot support it
- Never output a generic one-size-fits-all CV
- Never use creative section names that ATS may not recognize
- Never render empty sections
- Never prioritize design aesthetics over parsing reliability
- Never assume a US-style resume format for Ireland unless explicitly requested