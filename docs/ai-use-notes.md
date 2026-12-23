# AI-use notes

Working notes for the write-up's AI-use declaration: what the AI wrote, what I
checked, and the assumptions it made along the way. It opens with the product
idea, then gives an overview of what the project does today, and ends with the
build log, one entry per phase.

---

# Part 0 — The product idea

## Where it came from

This started as the CHS take-home (job AIL-2611): two small AI tools for an
HVAC, chiller and compressed-air service company in Dubai. The take-home is
done and submitted. **I am now building the idea out into a full product:
RepairScribe AI.**

## In one line

**RepairScribe AI is an AI operations assistant for HVAC and cooling service
companies. It turns messy input, like customer WhatsApp messages and overnight
meter flags, into clean, checked work that a human approves with one click.**

## The problem

- **Taking in service requests is slow and manual.** Customers phone or email
  when a chiller, cold room, compressor or AC fails, often in Arabic, Hindi,
  Urdu or another language. Dispatchers re-type details, chase serial numbers
  and miss urgent cases.
- **Billing checks drown the analyst.** A nightly rule engine flags about 150
  suspicious BTU-meter readings across about 2,500 meters. Someone has to read
  every line, work out what matters, and chase the right team. Lost revenue and
  billing disputes slip through.

## The two sides of the product

1. **Front door: customers → tickets.**
   - A customer sends a message on WhatsApp in their own language, as text, a
     voice note or a photo.
   - The AI understands it, identifies the customer and the machine, asks only
     for what is still missing, and spots emergencies.
   - The dispatcher gets a ready English ticket.
   - The AI never promises a time, price or warranty. Only the dispatcher
     confirms a visit.
2. **Back office: meter flags → work orders.**
   - Instead of 150 flag lines, the analyst gets a short ranked to-do list,
     e.g. "these 20 meters are one plant problem, AED X at risk, here is the
     draft work order for the plant operator".
   - Each job shows its cause, an honest confidence level ("cannot tell from
     this data" when that is the truth) and the money at risk, split into
     *bill held*, *bill too low* and *bill too high*.
   - A human approves, edits or rejects every draft.

## What makes it different from a chatbot

- **AI handles language only:** understanding, transcribing, reading photos,
  and writing replies, tickets and work orders.
- **Code makes the decisions:** what information is missing, what may and may
  not be said to a customer, all money arithmetic, grouping and ranking, and a
  fact check that the AI did not invent a meter, number or cause.
- **A human signs off on anything risky:** visit confirmations and work orders.
- **It keeps working when the AI fails:** fixed safe messages, template
  wording, and a ticket is still created. Nothing is lost.

That combination is what makes it safe to put in front of real customers and
real bills.

## Who it is for and why they pay

- **Users:** HVAC, chiller, cold-room, compressed-air and facility-management
  service companies, and specifically their dispatchers, billing analysts and
  site, plant and developer teams.
- **Value:**
  - less dispatcher and analyst time per ticket and per night;
  - customers can report faults in their own language, any time;
  - lost revenue and billing disputes are caught early;
  - safety cases are escalated at once;
  - every decision is logged and has a named owner.

## Roadmap toward a full product

| Area | Today (take-home) | Full product |
|---|---|---|
| Messaging | Simulated chat page | WhatsApp Cloud API (webhook, media download, template messages), plus email and web form |
| Data | JSON files | A real database (Postgres) with migrations |
| Users | Names typed in | Login and roles (dispatcher, reviewer, admin, technician) |
| Customers and machines | Static sample files | A customer and machine register, with imports and edits |
| Tickets | Queue + approve | Technician scheduling, job status, mobile view for technicians, SLA timers |
| Meter triage | Run from a script on CSVs | Nightly scheduled import, history across nights, notifications |
| New features | Design note only | **AI bill estimates** that hold up when a resident disputes them; a **monthly energy-efficiency report** per building, with fixes and AED savings |
| Operations | Local only | Deployment, monitoring, AI cost tracking, a dashboard of AI quality |
| Brand | Placeholder icon | Dark AI + hardware identity: a hex-nut hexagon with circuit traces, in cyan → violet |

## Open decision

- **One company (CHS) or SaaS for many companies?** Still to decide. SaaS needs
  separate accounts per company (multi-tenancy), per-company policies and
  branding, and subscription billing, which changes the architecture from the
  start.

---

# Part 1 — What this project is and what it does

## In one line

**RepairScribe AI** is my answer to the CHS take-home (job AIL-2611, "AI
Applications Lead"). It is two AI tools for a maintenance company that looks
after HVAC, chillers, cold rooms and compressed air. Rule behind both tools:
**the AI handles language, code enforces the rules and does the numbers, and a
person makes every decision that matters.** All data is synthetic.

| | Part A — Service Desk Assistant | Part B — Morning Meter Triage |
|---|---|---|
| Who uses it | Customers on WhatsApp-style chat, plus a human dispatcher | A billing/operations analyst each morning |
| Input | Text, voice notes and photos, in any language | One night's CSVs of BTU-meter rule flags, readings, meters, buildings, tariff |
| Output | An English ticket (JSON, checked against the schema) in a dispatcher queue, and replies to the customer in their own language | A ranked list of jobs with AED at risk and draft work orders (`summary.md`, `triage.json`), plus a review page |
| Human step | The dispatcher approves or rejects; only an approval sends a visit confirmation | The reviewer approves, edits or rejects each draft; **nothing is ever sent** |

## Tech stack

- **Next.js 16.5 + React 19.3** (App Router) for the UI and the API routes,
  with Tailwind 4.
- **TypeScript run directly by Node 24** (type stripping): no `tsx`, imports
  carry `.ts` extensions, no enums or constructor parameter properties.
- **Google Gemini** through `@google/genai` (stateless `generateContent`).
  The default model is `gemini-3.5-flash-lite`; the fallback is
  `gemini-3.8-flash`.
- **Ajv** (JSON Schema 2020) checks every structured AI output and the final
  ticket.
- **Vitest**: 420 tests across 27 files. The AI provider is mocked, so the
  tests make no network calls.
- Size: about 10,000 lines of TypeScript under `src/core/`.

## Architecture

```
app/            Next.js pages (/chat, /dispatcher, /review) + 13 thin API routes
src/core/
  shared/       config, LLM client, Gemini adapter, record/replay, rate limiter,
                error classes, JSONL run logger, prompt versioning
  partA/        intake, language, hours, safety, guardrails, fallbacks, tools,
                case state, engine, ticket, queue, dispatcher, outbox, prompts
  partB/        csv/load, rules, meter-level cases, grouping, money, assess,
                work orders, facts packet, AI text, fact checker, wording,
                report, review
scripts/        triage.ts, scenarios.ts, check-llm.ts, llm-smoke.ts
tests/          one Vitest file per area + helpers (fake provider, fixtures)
sample_data/    copy of the candidate pack's data (original left untouched)
recordings/     saved AI responses for replay mode (Part B only so far)
data/, logs/    runtime state and JSONL run logs (gitignored)
```

- All business logic is in `src/core/`, which imports nothing from Next or
  React. The `app/` layer only parses requests and returns JSON.
- Mocked parts: WhatsApp (the chat page stands in for it and replies go to
  `data/outbox.jsonl`), the database (JSON files under `data/`) and auth
  (reviewer and dispatcher names are typed in).

## Shared AI layer (`src/core/shared/`)

- **One LLM client** for every step: `transcribe`, `vision`, `chat`, `ticket`
  and `triage`. Each step can use its own model (`MODEL_<STEP>`).
- **Reliability**: a timeout (`LLM_TIMEOUT_MS`), retries with backoff
  (`LLM_MAX_RETRIES`) and a requests-per-minute limit (`LLM_MAX_RPM`). Errors
  are sorted into unavailable / quota / invalid output / not configured. If the
  main model is busy, the fallback model gets **exactly one** request.
- **Structured output**: every JSON answer is checked against its schema. If
  the answer is invalid, the client raises `LLMInvalidOutputError` and the
  caller falls back to fixed wording.
- **Record / replay** (`LLM_MODE=live|record|replay`): responses are stored
  under `recordings/`, keyed by the request, so a reviewer can run the project
  with no API key. `REPAIRSCRIBE_NOW` freezes the clock, because the Dubai time
  is part of the chat prompt and so part of the recording key.
- **Prompt versioning**: Part A and Part B each have their own
  `PROMPT_VERSION`, so rewording one part does not invalidate the other part's
  recordings.
- **Thought signatures**: Gemini's `thoughtSignature` on function-call parts is
  kept and sent back on later rounds, so multi-round tool calls work.
- **Run log**: every conversation, tool call, AI call, retry, fallback and
  final result is written to `logs/*.jsonl`.

## Part A — Service Desk Assistant, in detail

**Flow:** message → intake → conversation engine (AI + tools) → code checks →
reply to the customer + English ticket → dispatcher queue → human decision →
visit confirmation.

1. **Intake** (`intake.ts`)
   - Voice note → AI transcription in the right script (Devanagari for Hindi,
     Urdu script for Urdu, Arabic script for Arabic).
   - Photo → AI vision reads the serial number and error code from nameplates
     and controller screens.
   - A caption typed with a photo or voice note is kept as the customer's own
     words.
   - Guards against empty, oversized, too-long and unreadable input. An unclear
     voice note gets a polite "please resend".
2. **Language** (`language.ts`): the reply goes out in the language the
   customer actually used, even when their record says otherwise (S7). If the
   message carries no language signal, the record's `language_preference` is
   used.
3. **Conversation engine** (`engine.ts`) — the AI has four tools, all tied to
   the real sender's phone number (`tools.ts`):
   - `get_sender_profile` — phone → customer.
   - `list_sender_machines` — that customer's machines.
   - `find_machine` — look up a serial. It never shows another customer's
     machine.
   - `update_case` — record facts (symptom, error code, urgency, requested
     time, machine description).
4. **Code decides, not the AI:**
   - **Missing info** (`caseState.ts`): who and which site, which machine, the
     symptom and error code, urgency. The reply asks at most two questions at a
     time.
   - **Machine match**: `confirmed_by_customer`, `matched_from_photo`, inferred
     or unknown. The AI only reports where a serial came from. A guess is never
     treated as confirmed, and if several machines fit, the customer is asked
     which one (by type and location, never by serial).
   - **Duplicates** of tickets in `open_tickets.json` are flagged, but only
     against a confirmed machine.
   - **Requested time** is stored word for word as *requested, not agreed*.
     Words like "asap" or "jaldi" count as urgency, not as a time.
   - **Unverified senders** (unknown or non-authorised numbers): a ticket is
     still raised, nothing from the customer records is revealed, a serial is
     not required, and the dispatcher must call back before approving.
5. **Safety** (`safety.ts`): gas smell, smoke, sparks and similar → P1,
   escalated at once, with the emergency line sent once per conversation (and
   again only if a new symptom appears). A P1 that is not a safety case gets its
   own fixed message.
6. **Desk hours** (`hours.ts`): Dubai time. Outside hours the customer gets a
   closed-desk note once per case.
7. **Guardrails** (`guardrails.ts`): every outgoing message is scanned in
   English, Arabic, Hindi and Urdu, with Unicode-safe matching. Blocked: visit
   times, arrival windows, vague timing ("soon"), prices, "free", warranty and
   contract cover, technician names, other customers' data, saying "logged"
   while the case is incomplete, too many questions, and asking an unverified
   sender for a serial. A blocked reply is regenerated once; if it still fails,
   it is replaced with a fixed safe message (`fallbacks.ts`, four languages).
8. **Graceful failure**: if the AI is down or returns rubbish, the customer
   gets a fixed message **and a ticket is still created**. Conversations are
   capped at 12 customer turns.
9. **Ticket** (`ticket.ts`): English JSON checked against
   `ticket_schema.json`, even when the chat was in another language. A
   non-English field gets one rewrite, then the offending text is dropped. The
   customer's quoted requested time is left as they wrote it. Notes for the
   dispatcher say once, in plain words, whether the machine is confirmed.
10. **Queue and dispatcher** (`queue.ts`, `dispatcher.ts`,
    `dispatcherView.ts`): sorted by urgency (worst first), newest first within
    each urgency. Approve (with a visit date) or reject. Only an approval sends
    a confirmation, written in the customer's language, and code checks that
    the translation still has the right date and ticket id. The message goes to
    `outbox.ts` (append-only).
11. **UI**:
    - `/chat` — phone-style WhatsApp look: bubbles, ticks, attachments, sample
      contacts and files, the customer's own message shown while waiting, a
      typing indicator, and "New conversation".
    - `/dispatcher` — queue table with a 70% side drawer for ticket detail and
      the approval form.
12. **Scenarios** (`scripts/scenarios.ts`) run the seven visible cases (S1–S7):
    - S1 English, complete message.
    - S2 Arabic, machine not named.
    - S3 Hindi voice note + nameplate photo.
    - S4 Urdu + controller photo, customer asks for a time.
    - S5 unknown number.
    - S6 voice note that cannot be understood.
    - S7 Arabic voice note from a customer whose record says English.

    `--only` and `--interactive` are supported.

## Part B — Morning Meter Triage, in detail

**Flow:** CSVs → code (parse, merge, group, price, assess, rank) → AI writes
the wording only → fact checker → `summary.md` + `triage.json` → `/review`.

1. **Load** (`csv.ts`, `load.ts`): `reading_flag.csv`, `readings_last14.csv`,
   `meters.csv`, `buildings.csv`, `building_callouts.csv` and the tariff JSON.
   `--dir` points it at any other night that has the same columns.
2. **Rule table** (`rules.ts`) — 15 rules, each with a severity, the usual
   cause, the default owner, the default confidence, and what counts as
   evidence that the meter was fitted wrong:
   - **R1/R2/R3**: running total down / reset / negative.
   - **E1–E5**: no energy counted / kWh stuck / too low / too high / power
     mismatch.
   - **T1–T3**: temperature out of range / return colder than supply / supply
     water too warm.
   - **F1/F2**: water flowing backwards / flow with no temperature difference.
   - **U1/U2**: 4× the unit's usual night / readings frozen.
3. **Meter cases** (`meterLevel.ts`): a meter's several flag rows become one
   case, headed by its worst and most specific rule (e.g. T2 over the E5/F2 it
   causes, E1 over E3).
4. **Grouping by likely root cause** (`grouping.ts`):
   - Meters are first split by bill effect and sub-cause (`outcomeKey`).
   - They are then linked by gateway, install batch, identical anomaly or
     first-flagged night, and connected groups become one job.
   - Sharing tonight's date alone does not link flags.
   - A catch-up after missed nights is "Bill OK, no action".
5. **Money in AED** (`money.ts`), per night and in total so far, in three
   separate buckets that are never added together:
   - *bill held*;
   - *bill too low* (lost revenue);
   - *bill too high* (dispute or credit).

   Jobs with no bill effect are counted separately. The "if billed unchecked"
   figure is shown for R-rule faults (−13,140.55 AED on the sample night, which
   would bill as credits).
6. **Assess** (`assess.ts`): the cause, the confidence (high / medium /
   *cannot tell from this data*), the owner (site team, developer / data
   pipeline, plant operator, billing team) and the urgency (today / this week /
   scheduled / monitor). Urgency is scored from AED per night, how many meters
   are affected and how severe the rule is. If a meter read normally for weeks
   before the flag, the rule's "fitted wrong at installation" cause is ruled
   out and the confidence drops to "cannot tell".
7. **Work orders** (`workOrders.ts`): plain English, one per job, addressed to
   the right team, saying what to check, where (building, floor, meter IDs),
   why it matters and how urgent it is.
8. **AI wording** (`facts.ts`, `aiText.ts`, `prompts/triage.ts`):
   - The model gets a fact packet per group and writes prose only: the cause
     text, the checks, why it matters, and one summary paragraph for the night.
   - Its schema has no fields for owner, urgency, confidence, meters or AED, so
     it cannot change a decision or a number.
   - Groups are sent 15 per call, so a whole run is about 5 AI calls.
   - A batch refused because the service is busy is retried once at the end of
     the run. A quota error is not retried.
   - The model's titles are stored but not used, so every title in the list has
     the same format.
9. **Fact checker** (`textCheck.ts`): every meter ID, building, rule code,
   count and figure in the AI text must exist in that group's packet, and a
   "cannot tell" group must not claim a cause. A failure gets one correction
   attempt; after that the template wording is kept. A rejected draft is never
   shown in `summary.md`.
10. **Reviewer-facing wording** (`wording.ts`): no raw errors, JSON or score
    strings are shown to reviewers. Urgency is written as a sentence and dates
    as "21–23 Nov 2026".
11. **Report** (`report.ts`): `data/partB/<night>/summary.md` and
    `triage.json`. CLI flags: `--dir`, `--out`, `--no-ai`, `--help`.
12. **Review** (`review.ts`, `/review`):
    - Approve, edit (the original is kept) or reject (a reason is required).
    - The reviewer's name is typed for each decision, never remembered between
      jobs.
    - Decisions go to an append-only `review.json`. `triage.json` is never
      written to.
    - Decisions are matched to jobs by `group_id`, so they survive a re-run.
    - Times are shown in Dubai time. There is no send route at all.

**Sample night (2026-11-26) results:**

- 113 flag rows across 93 meters, grouped into 34 jobs.
- Bill held: AED 10,133.95.
- Bill too low: AED 2,030.05.
- Bill too high: AED 1,622.75.
- 8 jobs due today.
- 3 flags explained away (no action).
- 19 of 34 work orders use AI wording.

## How to run

```bash
npm install && cp .env.example .env
npm test                              # 420 tests, no network
LLM_MODE=replay npm run triage        # Part B with no API key
npm run dev                           # /chat, /dispatcher, /review on :3000
npm run scenarios                     # Part A scenarios (needs GEMINI_API_KEY)
npm run typecheck && npm run lint
```

## Deliverables and status

- **Code**: pushed to `github.com/Shubhashis-Roy/chs-service-assistant`
  (`main`). The latest commit is "fix: update ui & readme file".
- **Docs** (in `../docs/`): `AIL-2611_Design_Note.pdf`,
  `AIL-2611_Writeup.pdf`, and the demo video
  `AIL-2611_Shubhashis_Roy_CHS_Takehome_Demo.mov`.
- **Known limits**:
  - There are no Part A recordings yet (`scenarios/answers.json` is empty), so
    Part A needs an API key to show real replies; without one it shows the
    AI-down path.
  - The saved triage replay gives 19/34 AI wording and 15 templates.
  - The Arabic, Hindi and Urdu fixed messages need a native speaker's check.
  - Part B has been tested on one night of data only.
- **Future work**:
  - The real WhatsApp Cloud API.
  - Grouping a burst of messages into one turn.
  - A real database, auth and roles.
  - AI-estimated bills for untrusted readings.
  - Monthly energy-efficiency reports per building.

---

# Part 2 — Build log (what the AI wrote, what I checked)

## Part A, phase 1 — data, state, tools, language, hours
Written by AI: `src/core/partA/repo.ts`, `caseState.ts`, `tools.ts`,
`language.ts`, `hours.ts`, plus `tests/repo.test.ts`, `tests/language.test.ts`,
`tests/hours.test.ts`, `tests/tools.test.ts`.
Assumptions made: a number matching a contact whose `authorised` is not `true`
is treated exactly like a stranger, and the customer record is not returned at
all in that case (so there is nothing to leak); `normaliseSerial` keeps dashes
for readability but matching ignores them; the desk is closed at exactly 17:00;
an unintelligible voice note with no other signal is answered in the customer
record's `language_preference`.
Added to shared, with reason: `REPAIRSCRIBE_NOW` in `src/core/shared/config.ts`, because
the Dubai time sits inside the conversation prompt and therefore inside the
record/replay key — without a frozen clock no recording can ever replay.

## Part A, phase 2 — guardrails, safety, fixed messages
Written by AI: `guardrails.ts`, `safety.ts`, `fallbacks.ts`, and their tests.
Assumptions made: the scanner checks every language's patterns at once rather
than only the declared reply language, because the model sometimes answers in a
different language than asked; strings the customer used themselves are removed
from the "other customer" check, so echoing a name they just typed is not
flagged; the Arabic, Hindi and Urdu fixed messages are AI-drafted and still need
a native speaker's check (noted in the file).
One thing the AI got wrong that I caught: the first draft of the Hindi
closed-desk message used "अभी", which its own guardrail blocks as an immediacy
word — the fixed messages now have a test that scans all of them.
Prompt edit: added a rule to `CONVERSATION_PROMPT` telling the model to say
"your requested time" instead of repeating the time, so the scanner can stay
strict without fighting the prompt.

## Part A, phase 3 — intake and conversation engine
Written by AI: `intake.ts`, `engine.ts`, `llmFactory.ts`, `tests/engine.test.ts`.
Assumptions made: the chat model is given text only — a transcript and a
description of what the photo shows — never the raw bytes, which keeps later
turns cheap and the replay key stable; a serial read from a photo is never
trusted until `find_machine` confirms it; the closed-desk note is sent once per
case, not on every reply; the per-case run log shares one process-wide rate
limiter and recording store.
Not verified: whether Gemini requires `thoughtSignature` to be echoed back on
multi-round tool calls. No live two-round call has been made yet; if a 400
appears, `gemini.ts` will need to carry it.

## Part A, phase 4 — ticket, queue, dispatcher, outbox
Written by AI: `ticket.ts`, `queue.ts`, `dispatcher.ts`, `outbox.ts`, and their
tests.
Assumptions made: the ticket id lives on the queue envelope, not in the ticket,
because `ticket_schema.json` has no id field; `contract_level_on_record` is only
filled when the machine is confirmed to belong to this customer, so another
customer's contract level cannot be copied across; every row in
`open_tickets.json` counts as open; a ticket a dispatcher has already approved
or rejected is not overwritten by later conversation.

## Part A, phase 5 — scenario runner and recordings
Written by AI: `scripts/scenarios.ts`, `scenarios/answers.json` skeleton,
README "Running Part A", `.gitignore` change so `recordings/` is committed.
Assumptions made: scripted follow-up answers are fed while the ticket is still
`needs_info`, capped at six, so a runaway conversation cannot loop; the runner
refuses to run in record or replay mode without `REPAIRSCRIBE_NOW`.
Deliberately not done: the answers file is empty, because the content of the
Hindi and Arabic voice notes is not known yet and inventing answers would make
the demo prove nothing.

## Part A, input-gap pass — closing the unexpected-input holes
Written by AI: empty/oversize/too-long/stalled-conversation guards in
`intake.ts` and `engine.ts`, three new fixed messages, an off-topic and
gibberish section in `CONVERSATION_PROMPT`, "music" added to the transcribe
unclear rule, 14 more tests. First full run of `typecheck`, `lint` and `test`.
Things the AI got wrong that the tests caught: the guardrail's generic
"letters-dash-digits" ticket-reference mask was eating machine serials, so the
other-customer check could never see one; Arabic and Devanagari have no `\b` in
JavaScript regular expressions, so "free" (مفت) was matching inside "switch"
(مفتاح) and failing our own Arabic safety message; "Technician Rashid" slipped
past a case-sensitive role pattern; "between 10am" did not match because of a
trailing word boundary; and a new case defaulted to English, which masked the
customer record's language on an unintelligible first voice note.
Assumption made: the conversation cap is 12 customer turns, and at that point
the ticket keeps whatever summary it already had rather than being rebuilt.

Web UI (Part A): Claude wrote the two pages and the eleven route handlers, and I kept the app layer thin by hand - the only core additions were plumbing (an inbox on the case for the transcript, an in-memory per-case lock, upload and sample-file readers, a contact list, a queue sort, a queue remove, and the guardrail blocks on the engine result). Claude also proposed the first version of both pages with `useEffect` fetching straight into `setState`, which Next 16's React lint rejects; I moved the fetches to promise chains and the on-change reset into the event handler instead of disabling the rule.

Chat styling: Claude restyled /chat as a phone-width messaging column (bar, beige canvas, green outgoing bubbles with CSS tails, ticks, times, paperclip menu) with no change to the API routes or src/core, and I had it prove the result by driving headless Chrome over the devtools protocol: that screenshot pass is also how the dev overlay's one issue on the home page was identified as a 404 for /favicon.ico.

Thought signatures: Claude read the installed @google/genai types to confirm the field name and where it arrives (Part.thoughtSignature on each functionCall part), then replaced response.text/response.functionCalls with hand-written part reading so the token survives into data/cases/*.json and back out. I checked the fix by mutation: removing either half of it makes tests/gemini.test.ts fail. Error handling: I widened the engine to treat ANY provider error as an AI failure - a 400 classifies as "other" and used to escape as raw JSON into the chat - knowing the cost is that a bug of ours in the same block now reads as an AI outage in the customer reply, which is why the run log keeps the error name, message and stack.

Send feedback: Claude added an optimistic echo of the customer's own message plus a three-dot typing bubble, because a live test showed nothing on screen for the several seconds the model takes, which reads as a failed send. The echo is deliberately dropped only after the saved transcript arrives, so the bubble never blinks out between the two, and it carries a clock rather than the green ticks until the server has it.

New conversation: live testing showed the assistant's old replies surviving a reset, because the case file is deleted but the outbox is append-only and keyed on a case id derived from the phone number, so it is the same id again. Rather than delete from the record of what a customer was told, Claude added a per-case cursor; I asked for a count rather than a timestamp because REPAIRSCRIBE_NOW freezes the clock and several entries can share one.

Captions: a live test showed that typing a sentence and attaching a photo sent only the photo and left the words in the composer, so the customer's message was silently lost. Rather than fix that in the UI alone, Claude added an optional caption to the voice and image InboundMessage - one WhatsApp message carries both - because the caption is where the language signal lives (a photo has none) and is often the only usable sentence. My call on the half-case: when the file cannot be read but a caption came with it, the message is answered normally and the model is told the file failed, instead of replying only with the fixed "I could not read your photo".

Live-test fix batch: eight fixes from one live run. The two I made judgement calls on: the emergency line for a non-safety P1 gets its own fixed message, because appending the existing safety text would have told a customer whose cold room is failing to switch it off at the isolator; and "New conversation" now allocates a new case id rather than deleting the old case, because a dispatcher may already be working on that ticket. Claude wrote the keyword table for "customer describes equipment we have no record of" and I kept it deliberately dumb - it only has to answer "obviously not one of theirs", and a wrong guess costs one extra question on a call-back that is happening anyway. Every new behaviour was mutation-tested: removing the revision pass, the fixed-question net, the P1 rule or the mismatch note each makes a named test fail.

Small fix batch: the friendly confirmation date is built at midday UTC and named by Intl in Asia/Dubai, so the +04 offset is never written down anywhere - the dispatcher types a Dubai wall clock and the times pass through untouched. I kept the stored confirmed_visit in machine form and made only the customer-facing sentence readable, so sorting and the digit check on translations still work on an unambiguous value. The vague-timing guardrail was the risky one: "soon" is a common word, so I checked it against every fixed message in all four languages before keeping it, and the Arabic rule matches "فورا" rather than the bare root "فور" because our own outside-hours note contains "فور فتح".

Dispatcher drawer: the ticket detail moved into a right-side slide-over at 70% rather than the 50% of the admin UI it was modelled on, because this panel carries the summary, the customer record and the approval form side by side and the two columns are unreadable at half a screen. I had Claude verify it in headless Chrome over the devtools protocol rather than by eye: the measured width is 1120/1600px, the panel is full height and flush right, and Escape, the backdrop and the X each close it and restore the page scroll.

Requested time vs deadline: I had Claude trace the data path before touching anything, and it is already structurally correct - customer_requested_time is filled from state.facts.requestedTimeVerbatim, which only tools.ts writes from update_case, and the ticket model has no such field in its schema. So the S1 regression was the conversation model's judgement on one run, not a leak, and the fix is prompt work plus a test that pins the invariant. The prompt now gives the decision as one question ("is the customer asking US to come?") with request and non-request examples in all four languages, because the abstract rule had been there since the start and still lost a coin flip between two runs.
- Chat composer: single-line input replaced with an auto-growing textarea (Enter sends, Shift+Enter newline, caps at ~6 lines then scrolls); measured in headless Chrome over CDP.
- Chat bubbles: split the customer's own words (IntakeResult.customerText) from our reading of their file (originalText). The photo's English description was appearing inside the customer's own bubble; it still goes to the ticket and the internal view.
- FIX G (acknowledge a requested time): the conversation prompt already required it, so the fix was in code - replyProblems asks the model for it, and a fixed sentence from fallbacks.ts is appended when the reply still lacks it. Detected with the existing mentionsRequestedTime, so an acknowledgement the model wrote itself is left alone.
- FIX H (original_messages): intake stops putting vision descriptions and transcription notes into the ticket's record of what the customer said. Voice transcripts stay, marked [voice note]; descriptions go only to attachments[].description_en. The safety scan reads the description explicitly so nothing was lost there.
- FIX I (machine confirmation): the model now only reports where a serial came from; code decides machine_match. confirmed_by_customer needs the serial in the customer's own words, or an answer to a choice we recorded offering. matched_from_photo needs a vision read on this case (CaseAttachment.serialRead). One fitting machine is inferred and asked about; two or more leave it unknown and the reply names them by type and location, never serial.
- FIX J (unverified senders): computeMissingInfo now branches on verification. An unverified sender can never have their machine matched to the register, so a serial is optional for them and a stated description is enough; the ticket completes and the call-back policy still blocks approval.
- FIX K (no "logged" while incomplete): claimsRequestIsLogged in guardrails.ts, fed to the one rewrite as a problem, and the reply replaced outright by the fixed question if the model keeps the claim. Appending a question after "your request is logged" would have left the contradiction standing.
- S4 regression, read from logs/case-971500000105.jsonl: the photo match was fine (machine_confirmed true, matched_from_photo). The model simply omitted symptoms on that turn, and step 7 gated ticket creation on symptoms, so no ticket existed; the fixed question was hard-coded to ask for a serial regardless of what was missing. Fixed both: hasSomethingToReport opens a ticket on any reported fault, and fixedQuestion picks the question from the missing list.
- FIX L: machine_description was already a tool field; added the prompt instruction, a machine_description_en output on the ticket step, and supportedDescription - a word-overlap check against the customer's own messages before a model-written description is stored on the case.
- FIX M: a finished case has to sound finished. acknowledgesTheTicket requires a "logged" claim, plus the call-back promise for an unverified sender, whose ticket our own policy will not let a dispatcher book without one. Asked of the model once, then replaced by the fixed text. Also: unverified senders are never asked for a serial (asksForSerial), at most two questions per message (countQuestions), identity before machine in the fixed-question order, and safe_generic_ack now says "confirm the details" rather than promising a visit.
- FIX N: both prompts now carry the policy's urgency table verbatim, examples included, with the P2 line spelled out for a tripped production compressor. Code side: the urgency on the ticket is the one the conversation recorded (facts win over the ticket model's re-grade), so the reply and the ticket can no longer disagree about whether something is an emergency.
- FIX O: machineProvenanceNote replaces the blanket "NOT confirmed" note. A photo match reads "Machine identified from the customer's photo (serial X)"; only a records-inferred machine asks for a call-back; no internal enum names reach the dispatcher, in that note or in the tool's rejection note.
- Dispatcher queue: newest first within each urgency group (urgency still outranks age), at the user's request.
- FIX P: an English-only check on the assembled ticket, not just the model's draft - a symptom the conversation recorded via update_case reaches that field without the ticket model touching it. One rewrite with the offending fields named, then the offending text is dropped rather than guessed at: nothing is translated in code. The quoted customer_requested_time is the deliberate exception, because translating a time is how a visit gets missed.
- FIX Q: a voice note's transcript is our reading of audio, so it stays off the customer's own chat bubble - the recording is replayed instead, and only a caption typed beside it is shown as their words. The transcript still reaches the ticket (marked "[voice note]") and the internal view, where its author is clear.
- FIX R: "quickly", "asap", "jaldi", "فوراً" tell us how urgent it is, not when they want us. namesATime (clock time, part of day, or day reference, digits normalised first) gates requested_time in update_case; a speed word is refused with a warning that sends it to urgency_reason, plus a dispatcher note that they asked for an urgent visit without naming a time. Prompt and schema description say the same thing.
- FIX S: a serial the model admits it inferred is dropped when more than one of the customer's machines fits what they described - two cold rooms and "the cold room compressor" is not a choice. A serial it claims came from a photo or from the customer is kept and marked unconfirmed instead, because hiding its mistake helps nobody. findDuplicate now fires only on confirmed_by_customer or matched_from_photo: a duplicate flag off a guess gets a second, real fault closed.
- FIX T: the transcribe prompt names the script per language (Hindi → Devanagari, Urdu → Urdu script, Arabic → Arabic) with a counter-example for each; a romanised transcript is unreadable to the technician who speaks the language. The reply language survives a model that ignores it, because resolveReplyLanguage falls back to the reported language code when the script carries no signal.
- Composer: attaching a file left the cursor on the hidden file input the picker was opened from, where Enter re-opens the file dialog - so a customer who attached a photo or a voice note and pressed Enter saw nothing happen. attach() now returns focus to the message box, and the file inputs clear their value so the same file can be picked twice. Verified in Chrome over CDP with /api/chat/message intercepted (no model calls): with the fix all three paths post, without it the two that never touched the text box post nothing.
- FIX V1: "आपकी जानकारी सर्विस टीम को भेज दी गई है" is the same promise as "logged" and the claims-logged rule did not know it. The phrase table now covers sent/forwarded/noted in all four languages, so an incomplete case replaces that reply with the question instead of appending to it. Our own fallback wording was checked against the new phrases first - "भेजने के लिए" in the confirm-machine question is not a claim.
- FIX V2: the machine question is built in the reply's language. English names the type and where it is; any other language names the location alone and the question supplies the word for "unit" ("Chamber 1 वाली यूनिट"), because "the Cold-room condensing unit at Chamber 1" dropped into a Hindi sentence is our filing system talking. Nothing is translated in code: the location stays as the register writes it. The conversation prompt carries the same rule, since the model writes the question on the good path.
- FIX V3: the ticket model is now given the desk's computed missing_info and site_known instead of guessing what is open; the prompt says that list is the authority. It had been writing "the machine and site need to be verified" on a ticket whose site_id was filled in.
- FIX U1: what update_case refused, and why, now goes to the run log (tool_claim_refused) instead of onto the case. It was reaching notes_for_dispatcher through state.notes, where "the assistant offered PAC-SF-3310 as chosen by the customer from a list, but the customer was not asked" sat on a ticket that said confirmed_by_customer - our machinery described to a dispatcher, and still there after the customer had since confirmed the machine. find_machine's note about another customer's serial and narrowMachine's inference moved the same way.
- FIX U2: the ticket prompt now says notes_for_dispatcher is written from the case as it is now, carries nothing over from an earlier turn, never describes what the assistant did, never uses field or status names, says each thing once, and leaves the machine's status to the service desk.
- FIX U3: machineProvenanceNote writes one sentence per machine_match - confirmed by the customer, identified from their photo, not yet confirmed (with the location, so the dispatcher can say it on the phone), or not identified. That sentence is the only place the ticket states the machine's status.
- FIX U4: the emergency line is sent once per conversation. The case records what it was sent for (the safety wording found so far), and only a NEW safety symptom changes that signature and earns it again: repeating the number in every reply of a P1 reads as a fresh alarm until the customer stops reading it.
- Checked, no change needed: duplicate_of is a real ticket field set by code in assemble() from findDuplicate, and the /dispatcher Duplicate column reads that field. The live S7 run has RS-0001 -> TCK-24066. Added the end-to-end test it was missing.
- PART B STEP 1 (core triage, no LLM): `src/core/partB/` reads one night's six files, merges a meter's several flag rows into one case headed by the worst and most specific rule (R3>R2>R1, T2 over the E5/F2 it causes, E1 over E3), links meters by gateway / install batch / identical anomaly / first-flagged night and takes connected components, prices each meter once from its primary rule, and drafts a template work order per group. All arithmetic is code: the rule table from Appendix 1 and the tariff file are the only sources of a cause, an owner or a figure, so Step 2's model can only write prose around numbers it did not produce. `cannot_tell` is a real answer, not a gap - a T2 meter that read a normal temperature difference for weeks before the flag contradicts "sensors swapped at installation", and the report says so rather than picking a cause. Urgency is scored in code from AED/night, reach and severity, which is why a building-wide T3 worth AED 0 still comes out as "today". Proven by tests/partB-money.test.ts, tests/partB-grouping.test.ts and tests/partB-triage.test.ts (35 tests); all five mutants tried - duplicate meter rows, no catch-up allowance, E4 flipped to too_low, T3 priced as held, gateway link removed - were caught by the named test.
- PART B STEP 1 FIXES: (1) grouping now partitions on what the flag costs and which arm of its rule it fell down (`outcomeKey` = direction + sub-cause) before the link rules run, so a U1 that caught up after missed nights can never share a work order with a U1 nobody can explain - one draft cannot say "hold the bill" and "the bill is fine" at once, and a reviewer approving it would be approving two decisions. A catch-up now produces no work order at all: `requiresAction: false` sends it to `infoNotes` as "Bill OK, no action", so nobody chases it and nobody is dispatched. Timing alone no longer links flags that are new tonight (`nights_in_a_row` 1): every fresh flag carries tonight's date, so sharing it is not evidence - it was inventing a three-meter F1 "shared cause" in Block A out of nothing but the date. (2) `installationEvidence` on the rule table generalises the T2 check: when a rule blames how the meter was fitted (T2 crossed sensors, F1 fitted backwards, E1 sensors never wired) but the meter measured correctly for 3+ nights before the flag, confidence drops to cannot_tell and the reason names the contradiction. F1 is checked against flow history, T2/E1 against temperature history, so the evidence matches the claim being ruled out. All four F1 meters ran forwards for 12-13 nights first. (3) the headline is now three separate figures - bill held, bill too low, bill too high - plus the count of no-bill-effect jobs; nothing adds revenue we cannot bill yet to money we may owe back. (4) "if billed unchecked" is its own column in the CLI table, its own bullet on an R1/R2/R3 work order, and a report total (AED -13,140.55 tonight: the raw figures would bill as credits). Proven by tests/partB-assess.test.ts plus new cases in partB-grouping and partB-triage (364 tests); six mutants tried - timing guard removed, outcome dropped from the bucket key, catch-up made actionable, F1 unmarked as an installation fault, F1 checked against the wrong history, directions summed into one - all caught.
- PART B STEP 2 (the AI writing layer, mocked in tests): the model is given a fact packet per group (`src/core/partB/facts.ts`) built from the finished Step 1 report and nothing else, and is asked only for prose - `cause_text` and a work order's title, checks and why-it-matters, plus one paragraph for the night. The schema has no field for the owner, the urgency, the confidence, the meter list or any AED figure, so the model cannot change a decision or a number even by accident; code fills those around the text. Every answer goes through `textCheck.ts` before it is used: every identifier, rule code and figure in the text has to be traceable to that group's packet (7800.5, 7,800.50 and AED 7,800.50 are the same figure; AED 9,000 is an invention), stated counts have to match the packet's counts, a building that is not this job's is rejected, and when the code's confidence is cannot_tell the text may not promise a cause and must say we cannot tell from this data. A failed check gets one correction attempt listing the exact problems, then the job keeps its Step 1 template - as does any job whose call errors, runs out of quota or has no recording in replay mode, which is why `LLM_MODE=replay GEMINI_API_KEY= npm run triage` completes with 0 of 34 AI and 34 templates instead of crashing. Groups go up 15 to a call through the existing rate-limited client, Part B carries its own `PROMPT_VERSION` (so re-wording a work order does not invalidate Part A's recordings), and `--no-ai` skips the pass entirely. A rejected draft is never quoted in summary.md: an invented figure printed under a work order reads exactly like a real one, so the detail stays in triage.json and the run log. Proven by tests/partB-ai.test.ts (11 tests, all with a scripted provider - no real call); eight mutants tried - identifier check removed, number check removed, certainty check removed, no correction retry, batch error rethrown, batching disabled, AI text not marked as AI, rejected figure quoted into the summary - all caught.
- PART B STEP 2 FIXES, from the first record run (two runs, logs `…13-18-38-911Z-lalfd7` and `…13-24-01-928Z-h10tdr`, 19 of 34 groups AI both times): (1) `GEMINI_FALLBACK_MODEL` was blank, so the fallback path in llm.ts was dead at runtime and a 503 on gemini-3.5-flash-lite had nowhere to go; it is now gemini-3.8-flash, and `LLM_MAX_RETRIES` 3 -> 5 stretches the backoff from 3.5s to 15.5s. The spike that killed a chunk cleared in about 11s, so 3.5s was simply short. The fallback is shared with Part A by design (one config, every step) - README note still to write. (2) a batch was all-or-nothing: one 503 cost 15 of 34 work orders, and it was a different chunk each run (ranks 16-30, then ranks 1-15), identical error every time, prompt sizes within 200 tokens of the chunks that succeeded - the content had nothing to do with it. `addAiText` now halves a batch and retries each half once, but only for `LLMUnavailableError`: a daily quota or a malformed request does not get better when asked twice with fewer groups. (3) the fact checker was reporting ordinary hyphenated English as invented meter ids - "no-action" in the summary paragraph, and "catch-up"/"re-commission" were waiting to do the same - because shape alone cannot tell `BLK-A` from `catch-up` once the text is uppercased. A token now counts as an identifier only if it holds a digit or its prefix is one the packet itself uses, so `BLK-Z` and `MTR-X9999` are still caught while English is left alone; the packet's identifiers are collected in their original case, which is what makes capitals the signal. (4) the packet was handing the model `1622.749999999994` and then rejecting the `1622.74` it wrote, while the table underneath printed `1622.75`. Every money figure (and the derived kWh increments, same float noise) is now rounded the way the report rounds it, so the model sees exactly what a person will read and `1622.74` stays rejected - correctly, because it would contradict the table by a fils. Proven by tests/partB-textcheck.test.ts (10 tests) and two new cases in partB-ai (387 tests); six mutants tried - rounding removed, every hyphenated token an identifier again, prefix rule dropped for digits only, no split at all, split on any error including a daily quota, halves logged but never retried - all caught.
- PART B STEP 3 (the human review page): `src/core/partB/review.ts` holds every rule and `app/review/page.tsx` is a thin client over two API routes, the same shape as the dispatcher page. Three decisions are the point of the file. triage.json is never written to - it is the machine's account of the night, and a reviewer's opinion goes in `data/partB/<night>/review.json` beside it, so "what did the system say" and "what did a person decide" can never be confused with each other. The history is append-only: changing a decision adds an entry rather than replacing one, so an approval that was later rejected keeps both names and both timestamps, and the current status is just the last entry for that group. And nothing is sent: there is no send route in the application, approve records "approved - not sent", and the page carries a banner saying so. Decisions join to the triage by group_id, so re-running the triage keeps the decisions for groups that still exist and puts the rest back to pending without deleting anything (the view reports how many no longer match). Refusals are first-class: an unknown group_id, a missing reviewer name, a rejection with no reason and an empty edit are all errors, because each one would leave a record nobody could act on. An edit stores the reviewer's text and the draft it replaced, captured at the time, because the next triage run can regenerate the draft and "what did I change" has to still make sense afterwards. Proven by tests/partB-review.test.ts (12 tests) plus a dev-server smoke test of both routes (approve recorded, triage.json byte-identical afterwards, rejection with an empty reason refused with a 400); five mutants tried - history overwritten instead of appended, rejection reason made optional, edit not keeping the original, unknown group_id accepted, decisions joined to any group rather than by id - all caught. 399 tests green, `npm run build` clean.
- PART B WORDING (what a reviewer is allowed to be shown): the record run put `LLMUnavailableError: Gemini unavailable: {"error":{"code":503,...}}` straight into summary.md's header and into the review page's text note, and every work order explained its urgency as `score 8: money 3 (AED 375.15/night), reach 2 (...), severity 2, running 23 night(s) 1`. Both are honest and both are useless to a site engineer at seven in the morning - worse, a provider's JSON makes a working fallback look like a crash. New `src/core/partB/wording.ts` owns the two sentences they see instead: one fixed line when the AI pass ran but this job did not get its text ("AI wording unavailable (AI service busy or check failed); standard wording used."), and the urgency as a sentence built from the same factors the score uses ("This week: about AED 157.65 a night too high on 1 meter, running for 7 nights.", and for a job that costs nothing, what it reaches instead). `nightsRunning` is now a field on the group rather than a join done twice. Nothing is lost: the provider error stays in `text.notes` and the group's `textNotes` in triage.json and in the run log, and `urgencyReason` keeps the score, because that is how the ranking is defended. Proven by tests/partB-wording.test.ts (7 tests) which scans every reviewer-facing string in the review view and every line of summary.md for JSON braces, exception names, error codes, provider statuses and stack traces, against a night where every model call fails with the real 503 body. Lowercase "error" is deliberately allowed - "a software or decoding error in the reading pipeline" is R3's cause in the rule table, and banning the word would mean lying about the rule. Three mutants tried - the raw failure handed back as the text note, the fallback reasons put back in the summary header, urgency falling back to the score string - all caught.
- PART B TITLES: the model's `work_order.title` is now kept and not used. A ranked list is scanned, not read, and after the first clean record run the page held two title styles at once - "Block C: E1 - meter counting no energy (4 meters, one likely cause)" from code next to "Block C: New meters never counted energy" from the model - so comparing two rows meant parsing each line instead of reading the same three fields in the same order. `applyText` now leaves `workOrder.title` alone and stores the model's version in `ai_title_unused` on the group, which keeps it in triage.json for the record and out of summary.md, the review page and the edit box. The title is also no longer passed to the fact checker: it is never displayed, and failing a whole entry over a sentence nobody reads would cost good prose for nothing - the trade is that an invented id in an unused title is now only recorded, not caught. No change to the prompt or the schema, so PROMPT_VERSION stays 42e16cbe6e70 and every recording still replays. Proven by two tests in partB-ai (same title format for an AI group and a template group in one report; the model's title reaches neither summary.md nor the edit box); both mutants - the AI title applied to the work order again, and the AI title not kept at all - were caught. `LLM_MODE=replay GEMINI_API_KEY= npm run triage`: 34 of 34 AI, 5 llm_calls all "replayed", no retries, no fallback, no key.
- PART B WORDING (confidence and money basis, code text only): (1) when a fortnight of normal readings rules out an installation fault, the reason no longer passes a verdict on the textbook cause. It was "The signals conflict: these meters read a normal temperature difference ... so sensors swapped at installation cannot be the cause"; it is now "These meters read a normal temperature difference for at least 8 nights before 21 Nov 2026, so this was not there from installation: something changed around 21-23 Nov 2026, and this data does not say what." "X cannot be the cause" is a stronger claim than fourteen readings can carry and is the kind of sentence an engineer is right to argue with; "it was not there from installation" is exactly what the history shows. Dates are written the way a person writes them - `formatNightRange` gives "21-23 Nov 2026", "28 Nov - 3 Dec 2026", "28 Dec 2025 - 3 Jan 2026" - because a list of ISO strings in a sentence is something only a machine reads. (2) "How the money was worked out" now leads with one line per method - "T2: readings cannot be trusted, so each bill is held or estimated at the unit's usual night: 9 meters, 307.4 kWh a night in total." - with the per-meter lines behind a toggle on the page and kept in full in triage.json. Nine meters held the same way is one finding applied nine times, not nine findings; printed in full it read as nine paragraphs differing by a decimal. A single-meter group still explains itself, because no roll-up of one line improves it, and a job with no bill effect gets no kWh figure, because 0 kWh is the absence of a measurement rather than one. Proven by six new tests in partB-wording plus tightened assertions in partB-assess and partB-triage (414 tests); four mutants - the old verdict wording restored, ISO dates passed through raw, the roll-up removed, the roll-up applied to a single meter - all caught. COST: the packet carries the code's own sentences (`confidence_reason`, `notes`), so changing them changed the prompt text and two of the five recordings no longer match. Replay is 4 of 34 until a fresh record run. The prompt and schema are untouched and PROMPT_VERSION is still 42e16cbe6e70 - the version covers the template, the recording key covers the text - so the lesson for next time is that a packet should carry the facts behind a sentence, not the rendered sentence.
- PART B RETRY STRATEGY, from the 14:30 record run (44 Gemini requests, 36 of them 503s, 15 work orders lost): the 503 spike lasted about four minutes and everything batch 1 did - the call, the fallback, both halves of the split and both of their fallbacks - finished ten seconds before the service came back, while batch 2 then succeeded on its second attempt. Nothing was wrong with the batch; it used up every chance it had inside the bad window and was never looked at again. So (A) a batch refused with `LLMUnavailableError` is now put aside and retried once at the end of the run, after the summary call: the rest of the run takes minutes, which is the cheapest gap to wait out an outage, and in that run the retry would have landed about thirty seconds after recovery. A quota error or a bad request is not deferred - it fails the same way later and would come out of tomorrow's quota. (B) the in-line split-on-503 is removed. It was the wrong remedy for the symptom: halving a batch cannot help when the model itself is refusing, and in the only run that exercised it it spent 24 of the 44 requests and recovered nothing. (C) `runWithFallback` in shared/llm.ts now gives the fallback model one request instead of a second full retry loop - a model that is busy now was busy a second ago, and the fallback is the scarcer one: that run spent 18 requests on a model whose free tier is 20 a day, all 503s. Part A uses the same client and the same path; its tests pass unchanged. Projected on the same outage: 14 requests for batch 1 instead of 36, 2 on the fallback instead of 18. `ai_text_split` is gone from the run log and `ai_text_retry` replaces it. Proven by four new tests in partB-ai (retried once after the summary, in that order; still busy at the end keeps templates; a daily quota is not deferred; only the refused batch is redone) and one in llm-reliability (3 attempts on the step's model, exactly 1 on the fallback); four mutants - no deferral, retry moved before the summary, quota deferred too, fallback given the full loop again - all caught. 417 tests green. No triage run: replay would overwrite the record run's triage.json with the stale-recording result, and a live run was not mine to make.
- PART B REVIEW, SIGNING A DECISION: the reviewer name has moved off the filter bar and onto each job, in the "Your decision" panel beside Approve / Edit / Reject, and it starts empty every time a job is opened. The old field was typed once and remembered in localStorage, which is wrong for the way this page is actually used: a night's jobs are split between people, so a name left in the box signs whatever the next person decides, and the one record that says who to go back to about an approval becomes the name of whoever reviewed the job before it. Approve, "Save and approve" and "Reject this job" are disabled until a name is typed, with a hint under the field saying why it is not carried over; the Edit button still opens the editor, because reading the draft in the box is not a decision. The refusal itself stays in `recordDecision` - the disabled buttons are a convenience, not the rule. What a decision reads as is now built in review.ts, not the page: `decisionLine` gives "Approved by Aisha, 26 Nov 2026, 09:10 Dubai time" and the view carries it on the row, on the panel, and on each entry of the collapsed `earlier` list, so the list, the detail and the history cannot drift apart and the Dubai clock is applied in exactly one place. Decisions are still stored in UTC, because a stored timestamp has to mean one thing; 05:10Z is the morning meeting in the office that reads this. The reason is shown beside a rejection in both places. Nothing in the history changed shape - the file is still append-only and triage.json is still never written. Proven by three new tests in partB-review (an unsigned decision refused for all three actions with nothing written; a name stored per decision and read back on the right row, with 05:10 UTC shown as 09:10; the replaced decision keeping its own name and time in `earlier`); three mutants - the timezone set to UTC, `earlier` emptied, the name requirement replaced by a default of "unknown" - all caught. 420 tests green, build clean.
- README FOR REVIEWERS: rewritten as eleven short sections (what it is, quick start, modes and every .env variable, Part A, Part B, design choices, what is mocked, assumptions, known limits, tests, layout). Every command in it was checked against package.json before it was written - `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `triage`, `scenarios`, `check:llm`, `llm:smoke` are the only scripts that exist, and the flags quoted (`--dir`, `--out`, `--no-ai`, `--help`, `--only`, `--interactive`, `--answers`) come from the two scripts' own argument parsers. Three claims the old README made did not survive the check and are now corrected rather than repeated: (1) it said the whole of Part A runs with no key from `recordings/`, but `recordings/` holds only `triage/` - there are no Part A recordings at all, so Part A without a key demonstrates the AI-is-down path and nothing else, and the quick start says so instead of promising otherwise; (2) it said the dispatcher's approve form will not submit without the call-back tick, but the form only disables on `needs_info` - the refusal is `approveVisit` in dispatcher.ts, which is where it belongs and is now how it is described; (3) `LLM_MAX_RETRIES` is 3 in config.ts and 5 in .env.example, so the table says both. The quick start is five commands by dropping `npm run scenarios` from it rather than by inventing a `demo` script, since no code change was allowed and a sixth command that cannot work without a key is worse than an honest note. Known limits are measured, not guessed: replay today gives 19 of 34 jobs AI wording and 15 templates, read from the 14:30 record log and the 14:34 replay log (4 recordings on disk, one batch of 15 never recorded), and the summary paragraph's spelled-out numbers ("ten thousand one hundred thirty three decimal nine five AED") are quoted from the committed summary.md. No code was touched and no API call was made.
- WEBSITE, LOGIN AND APP SHELL: the design was made as a static HTML/CSS/JS bundle (Claude artifact, saved to ~/Downloads/RepairScribe AI) and ported into Next.js by Claude Code. `/` is the marketing site, `/login` a preview sign-in (any email + 8-character password; no auth backend yet, and the form says so), and `/app` the new app shell with a SAMPLE-data dashboard; its Conversations, Dispatcher queue, Meter triage and Reviews views link to the working `/chat`, `/dispatcher` and `/review`. The one structural decision: the new pages live in their own root layout, `app/(site)`, and the existing tools moved unchanged into `app/(tools)`, because the design's CSS styles bare `section`, `footer` and `dialog` and a `.link` class that would otherwise leak into the Tailwind pages and into each other. For the same reason the three new pages link to each other with plain `<a>` (a full page load), with the two lint rules that object switched off line by line and the reason written beside them. Landing markup was converted from HTML to JSX by a script and kept as a server component; its behaviour (theme, menu, tabs, hero animation, savings calculator, demo dialog) is one client component that only attaches listeners and removes them on unmount. The placeholder logo in the bundle was replaced with the real ChatGPT-made logo: the icon was cut out of the full PNG and its navy background made transparent (each pixel un-composited off the background colour, so the glow keeps its real colour instead of a dark fringe), giving `public/brand/logo-mark.png` (128px, used on the pages) and `app/icon.png` (512px, the browser tab icon). The old `favicon.ico` was removed so the tab shows it; the full original stays in `public/brand/repairscribe-logo.png`. Tool pages' Home link now goes to `/app`. Checked: typecheck, lint, 421 tests, `npm run build`, and screenshots in headless Chrome via the DevTools protocol at 1440px and an emulated 390px phone in both themes - no horizontal scroll on any page. Not verified: real devices, and Safari.
- HERO REDESIGN, at the user's request after comparing with a reference site: the two-column hero (headline left, paragraph and three equal buttons right) read as crowded, so it is now one centred column - an eyebrow line, a two-line headline whose second line ("Turned into approved work.") is in the brand gradient behind a tilted icon tile, one sentence of copy, and the three calls to action merged into a single pill-shaped bar where "Book a demo" is the only filled button and "See how it works" / "Reduce costs" are quieter links beside it. The first headline line was shortened to "Every fault, every meter flag." so the headline stays two lines at 1440px instead of three. The square grid behind the hero became dotted glow fields on both edges, faded to 30% on phones so they do not sit behind the paragraph. On phones the bar stacks with the main button on top. Checked by screenshots at 1440px, 820px and an emulated 390px phone, dark and light, no horizontal scroll.
- HERO BACKGROUND ANIMATION, from a reference image the user supplied: `app/(site)/HeroCanvas.tsx` draws a twisting ribbon of 42 thin wave lines (one shared shape, each line shifted in phase, so it reads as a ribbon) and a drifting network of 28-90 nodes, scaled to the screen area, that link with fading lines when within 150px, in the brand cyan-to-violet with a separate light-theme palette. It replaces the dotted edge fields. Cost controls: one canvas, pixel ratio capped at 2, no work while the hero is off screen or the tab is hidden, and a single still frame under prefers-reduced-motion; a theme change repaints it in the new colours. Readability: a CSS mask dims it behind the headline. Checked: screenshots in both themes and on an emulated phone, and a frame hash taken one second apart differs, so it really animates. Not measured: frame rate or battery on low-end phones.
