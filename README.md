<div align="center">

<h1>🛠️ RepairScribe AI</h1>

<p>
AI service desk for HVAC, chiller, cold-room and compressed-air maintenance —
built with Next.js, TypeScript, Google Gemini and Vitest.
</p>

<p><b>The AI listens, reads and writes. Code enforces the rules. A human makes every decision that matters.</b></p>

</div>

<hr>

<h2>Description</h2>

RepairScribe AI has two tools that sit in front of a maintenance company's
service team:

1. **Service Desk Assistant** — customers report a broken machine on a
   WhatsApp-style chat, in their own language, by text, voice note or photo.
   The assistant collects the details and drafts a ticket for a human
   dispatcher.
2. **Morning Meter Triage** — every night a rule engine flags suspicious
   readings on apartment cooling (BTU) meters. The triage tool turns a long
   list of flags into a short, ranked to-do list with draft work orders for a
   human to approve.

All data in this repo is synthetic.

<h2>Use cases</h2>

- **A cold room stops cooling at night.** The owner sends a Hindi voice note
  and a photo of the nameplate. The assistant transcribes the note, reads the
  serial number off the photo, finds the machine, marks it urgent and replies
  in Hindi — the dispatcher gets a clean English ticket.
- **A customer asks for "3pm today".** The request is recorded word for word
  as *requested, not agreed*, and passed to the dispatcher. The assistant never
  promises a time, price or warranty.
- **A message arrives from an unknown number.** A ticket is still raised, but
  nothing from the customer records is revealed, and the dispatcher must call
  the number back before approving it.
- **150 meter flags overnight.** Instead of reading every line, the analyst
  sees ranked groups (e.g. "20 of 120 meters in Block D report supply water
  too warm — probably one plant problem, not 20 faults"), each with the money
  at risk and a draft work order addressed to the right team.

<h2>Features</h2>

#### 💬 Service Desk Assistant

- **Any language** — English, Arabic, Hindi, Urdu and more. Replies in the
  language the customer *actually* used, even if their record says otherwise.
- **Voice notes and photos** — voice notes are transcribed; nameplate and
  controller-screen photos are read for serial numbers and error codes.
- **Short follow-ups** — at most two questions at a time, only for what is
  still missing: who and which site, which machine, the symptom and error
  code, and how urgent it is. *What is missing is computed by code, not
  guessed by the AI.*
- **Customer and machine lookup** — phone number → customer, serial or photo →
  machine. Asks which one when a customer has several machines. Flags
  duplicates of already-open tickets.
- **English ticket JSON** — validated against a JSON schema, even when the whole
  chat was in another language.
- **Guardrails in code** — every outgoing message is scanned before it is sent:
  no visit times, arrival windows, prices, warranty or contract cover, no
  technician names, no other customers' data. A blocked reply is regenerated
  once, then replaced with a safe fixed message.
- **Safety rules** — gas smell, smoke, sparks and similar cases are escalated
  at once and the customer gets the emergency line.
- **Human approval** — tickets wait in a dispatcher queue (worst first). Only
  the dispatcher's approval sends a visit confirmation, translated into the
  customer's language with the date and ticket id checked.
- **Graceful failure** — an unclear voice note gets a polite "please resend";
  if the AI is down or returns rubbish, the customer gets a fixed message and a
  ticket is still created so no request is lost.
- **Full run log** — every conversation, tool call, AI call and final ticket is
  written to JSONL.

#### 📊 Morning Meter Triage

- **Groups by likely root cause** — e.g. several meters on the same floors of
  one building, or most of a building breaking the same rule.
- **Money at risk in AED** — per night and total so far, kept in three separate
  buckets: *bill too low* (lost revenue), *bill too high* (dispute / credit)
  and *bill held*. Flags that don't affect the bill say so.
- **Cause and confidence** — with an honest *"cannot tell from this data"* when
  that is the truth.
- **Draft work orders** — plain English, one per job, addressed to the site
  team, the developer or the plant operator: what to check, where (building,
  floor, meter IDs), why it matters, how urgent.
- **Human review page** — approve, edit (original kept) or reject (reason
  required) each draft. Decisions are stored as append-only history.
  **Nothing is ever sent.**
- **Fast and cheap** — one run over a night's file takes minutes and makes only
  a handful of AI calls; re-runnable on any night's CSVs with the same columns.

<h2>How it works</h2>

#### Service Desk Assistant

```
Customer message (text / voice / photo)
        │
        ▼
 Intake ── voice → AI transcription · photo → AI vision (serial, error code)
        │
        ▼
 Conversation engine ── AI with 4 tools: look up customer, list machines,
        │               find machine by serial, update the case
        │               (tools are bound to the real sender's phone number)
        ▼
 Code checks ── what's missing · safety · desk hours · guardrail scan
        │
        ├──► Reply to customer (in their language)
        ▼
 Ticket (English JSON, schema-validated) ──► Dispatcher queue
                                                   │
                                     human approves / rejects
                                                   ▼
                                  Visit confirmation to customer
```

#### Morning Meter Triage

```
reading_flag.csv + readings_last14.csv + meters.csv + buildings.csv + tariff
        │
        ▼
 Code: parse → group by root cause → AED at risk → cause & confidence
       → owner & urgency → ranked jobs
        │
        ▼
 AI: writes the explanation and work-order wording only
        │
        ▼
 Fact checker: every meter ID, building, floor, rule and number in the AI's
 text must exist in the data ── fails twice? keep the template wording
        │
        ▼
 summary.md + triage.json ──► /review page (approve / edit / reject)
```

<h2>Role of AI</h2>

The core design choice: **use AI for language, use code for rules and numbers.**

| Task | Who does it | Why |
|---|---|---|
| Understanding any language, transcribing voice, reading photos | 🤖 AI | This is what language models are good at |
| Talking to the customer, choosing the next question | 🤖 AI | Natural, short WhatsApp-style replies |
| Writing the ticket summary and work-order wording | 🤖 AI | Plain, readable English |
| Deciding what information is still missing | ⚙️ Code | Must be reliable, not a judgement call |
| Matching a machine (confirmed / from photo / guessed) | ⚙️ Code | The AI only reports where a serial came from |
| Blocking promises of time, price, warranty | ⚙️ Code | A prompt can be ignored; a scanner can't |
| All arithmetic, grouping, AED amounts, ranking | ⚙️ Code | Numbers must be exact and repeatable |
| Checking the AI didn't invent a meter, number or cause | ⚙️ Code | Fact checker against the source data |
| Confirming a visit, approving a work order | 👤 Human | Anything risky stays with a person |

If the AI service is down, both tools keep working: the assistant falls back
to fixed messages and still creates a ticket; the triage falls back to template
wording and still produces the full report.

## How to set up locally

### 1. Clone the repository and install

```bash
git clone https://github.com/Shubhashis-Roy/chs-service-assistant.git
cd chs-service-assistant
npm install
```

Requires **Node.js 24** (the scripts run TypeScript directly).

### 2. Create your `.env`

```bash
cp .env.example .env
```

### 3. Pick a mode

- **No API key?** Set `LLM_MODE=replay`. Saved AI responses in `recordings/`
  are served instead — no key, no network.
- **With a key:** get a free key from
  [Google AI Studio](https://aistudio.google.com/apikey), set
  `GEMINI_API_KEY=...` and `LLM_MODE=live`.

### 4. Run the tests

```bash
npm test          # 420 tests, AI provider mocked, no network
```

### 5. Run the meter triage

```bash
LLM_MODE=replay npm run triage
```

Writes `data/partB/<night>/summary.md` and `triage.json`.

### 6. Start the app

```bash
npm run dev
```

Open http://localhost:3000 → the website (`/`), sign-in (`/login`) and the app shell (`/app`). The working tools are `/chat`, `/dispatcher` and `/review`.

### 7. Run the chat scenarios (needs a key)

```bash
npm run scenarios                             # all sample conversations
npm run scenarios -- --only S3 --interactive  # one scenario, you type the answers
```

To make them replayable later, record once with a fixed clock:

```bash
REPAIRSCRIBE_NOW=2026-12-07T09:30:00+04:00 LLM_MODE=record npm run scenarios
```

### Environment variables

- `GEMINI_API_KEY` — Google AI Studio key. Not needed in replay mode.
- `GEMINI_MODEL` — main model (default `gemini-3.5-flash-lite`).
- `GEMINI_FALLBACK_MODEL` — tried once if the main model is busy or out of quota.
- `MODEL_TRANSCRIBE`, `MODEL_VISION`, `MODEL_CHAT`, `MODEL_TICKET`,
  `MODEL_TRIAGE` — optional per-step model overrides.
- `LLM_MODE` — `live` (default) · `record` · `replay`.
- `LLM_TIMEOUT_MS`, `LLM_MAX_RETRIES`, `LLM_MAX_RPM` — reliability settings.
- `REPAIRSCRIBE_NOW` — freezes "now" (desk hours, timestamps). Required for
  recording and replaying chat scenarios, because the current time is part of
  the chat prompt.

### Other commands

```bash
npm run typecheck
npm run lint
npm run triage -- --dir path/to/other/night   # another night's CSVs
npm run triage -- --no-ai                     # templates only, no AI calls
npm run check:llm                             # one real API call
npm run llm:smoke                             # real voice-note + photo call
```

## Project structure

```
app/                Next.js pages (/chat, /dispatcher, /review) and API routes
src/core/partA/     Service Desk Assistant: intake, language, safety,
                    guardrails, tools, engine, ticket, queue, dispatcher
src/core/partB/     Meter Triage: load, group, money, assess, work orders,
                    AI wording, fact checker, report, review
src/core/shared/    Config, LLM client, Gemini adapter, record/replay,
                    rate limiter, run logger
scripts/            triage, scenarios, LLM checks
tests/              Vitest, one file per area
sample_data/        Synthetic customers, machines, meters and flags
recordings/         Saved AI responses for replay mode
data/, logs/        Runtime output (gitignored)
```

All business logic lives in `src/core/` with no Next.js imports; the `app/`
layer only parses requests and returns JSON.

## What is mocked

- **WhatsApp** — messages arrive through the chat page and replies go to
  `data/outbox.jsonl`; nothing is sent to a real phone.
- **Database** — state is JSON files under `data/`.
- **Auth** — none; the dispatcher and reviewer names are typed, not logged in.

## Known limits

- Chat scenarios have no saved recordings yet, so the assistant needs an API
  key to show real replies (without one it shows the "AI is down" fallback).
- In the saved triage run, 19 of 34 work orders use AI wording and 15 use the
  template, because the AI service was busy during recording.
- Fixed fallback messages exist in English, Arabic, Hindi and Urdu; the
  non-English ones need a native speaker's check.
- The triage has been tested on one night of data only.

## Future improvements

- Connect the real WhatsApp Cloud API (webhook in, media download by id,
  template messages for confirmations).
- Group a burst of messages (text + photo + voice) into one turn.
- A real database, authentication and roles for dispatchers and reviewers.
- AI-estimated bills for untrusted readings, and a monthly energy-efficiency
  report per building.
