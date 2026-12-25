# Meeting action tracker

As volunteer treasurer for a charity that runs school debating tournaments across New Zealand, I saw how much work landed on the president after each weekly meeting. Someone had to read back through the minutes, work out who had agreed to what, chase deadlines and remember which decisions needed another discussion.

I built a tracker that turns Google Docs minutes into a review queue in Google Sheets. Once the committee has checked the assignments, the tracker can email each person their tasks, remind them about deadlines and bring deferred decisions back to the president. It also saves planning advice for next year’s organisers, so we don't lose organisational knowledge when council roles change hands.

## From a meeting to a reminder

Here’s a fictional example of what a minute-taker might write under **Regionals**.

> Jo sent last year’s results to schools. Jo will email the entry form by 9 May and Sam will collect replies. Once the venue confirms capacity, we’ll decide whether to open a waitlist. Last year the lift was locked when registration opened. For future events, check step-free access before registration.

That paragraph contains three different kinds of information. Here’s how the tracker is designed to handle each one.

| What the minutes say | Where it goes | What happens next |
| --- | --- | --- |
| Jo will email the form by 9 May | Pending Approval → Action Register | The reviewer checks Jo’s email and the stated deadline. |
| Sam will collect replies | Pending Approval → Action Register | The tracker proposes a default deadline and flags it for review. Jo’s deadline applies only to Jo. |
| The waitlist decision depends on venue capacity | Pending Approval → Meeting Follow-ups | The president gets a reminder to revisit the decision at the scheduled meeting. |
| Check step-free access before registration | Council Notes → Regionals/convenors | Future organisers can find the recommendation when planning another event. |

Jo already sent the results, so that sentence should create no new task. Recognising completed work reliably turned out to be one of the harder parts of the project.

## How it works

1. **Select the minutes.** A committee member opens the Council Operations menu in Sheets and selects a Google Doc by name. Apps Script searches the configured Drive folder, identifies the meeting date and checks the processing log to avoid importing the same document twice.
2. **Extract candidate records.** Apps Script sends the minutes, meeting date and active members’ names and roles to GPT-OSS-20B through the Groq API. A JSON schema defines the fields for actions, follow-ups and notes, including a supporting quotation and model confidence.
3. **Review the proposed work.** The Pending Approval sheet puts the description, owner, email, deadline and flags alongside the source text and document link. The reviewer can correct the row, approve it or reject it. Shared and unmatched owners need manual routing. The default deadline is configurable and starts at seven days after the meeting. This keeps a human in the loop, ideally we can eventually remove the review gate. 
4. **Notify the right people.** A menu command groups newly approved tasks into one email per recipient and records when each notification was sent. An optional daily trigger checks upcoming and overdue tasks. Completed and cancelled tasks are skipped.
5. **Bring decisions back.** An optional Tuesday email lists follow-ups due for discussion. The president can mark them resolved, dismiss them or carry them forward with a new meeting date. Old items left at “To revisit” expire so the list stays manageable.

**Notes take a shorter route.** Apps Script checks the category, confidence range and whether the quoted text appears in the minutes. It skips duplicate descriptions within a category and saves valid notes directly, without approval. A matching quote establishes that the passage exists. It cannot guarantee that the model summarised it accurately.

## Architecture

```mermaid
flowchart TD
    A[Google Docs minutes] --> B[Apps Script import]
    B --> C[Groq structured extraction]
    C --> D[Actions and follow-ups]
    C --> E[Check note evidence and category]
    D --> F{Committee review}
    F -->|Approve action| G[Action Register]
    F -->|Approve follow-up| H[Meeting Follow-ups]
    F -->|Reject| I[Record rejection]
    G --> J[Task emails and reminders]
    H --> K[Tuesday email to president]
    E -->|Valid and distinct| L[Council Notes]
```

The model interprets informal language. Apps Script handles directory lookups, date arithmetic, approval state, duplicate checks and delivery. That division lets me change the extraction prompt without rewriting the reminder system.

## How I evaluated the tracker

**I prioritised recall because a missed task can stay invisible until the deadline passes.** A reviewer can dismiss an extra suggestion. An email assigning work to the wrong person can also damage trust, so I measured owner accuracy separately.

I built a manually reviewed reference dataset, or *golden set*, from four development meetings. It contained **43 actions, 12 follow-ups and 23 notes**, plus 40 examples of passages that should produce no record. I reserved a fifth meeting for a later holdout evaluation.

The evaluation runner uses the same extractor as the tracker and writes predictions to a separate spreadsheet. It saves the configuration and raw JSON so I can inspect errors and resume interrupted runs without processing completed meetings again.

For the primary scores, I matched each prediction to at most one reference item from the same meeting with the same type and core meaning. I measured precision and recall, then used F2 to give recall more weight. I also reviewed split tasks and work that appeared in the wrong category. A responsibility filed as a note is still visible, but it won’t generate a task reminder.

### Five prompt versions and two repeat runs

I revised the prompt after reviewing errors such as completed work returning as a task and shorthand assignments going missing. In v1, the model copied four policy examples from the prompt into an unrelated meeting. Removing those examples stopped that error in v2, but the model then missed all five real assignments when the list appeared. Later versions used fictional examples and more explicit instructions for reading lists.

| Run | Actions found | Action recall | Overall precision | Overall recall | Overall F2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| v1 · baseline | 31/43 | 72.1% | 56.1% | 59.0% | 58.4% |
| v2 · remove real examples | 24/43 | 55.8% | 55.4% | 46.2% | 47.7% |
| v3 · fictional example | 28/43 | 65.1% | 58.0% | 51.3% | 52.5% |
| v4 · broader extraction | 37/43 | 86.0% | 47.5% | 73.1% | 66.0% |
| v5 · verify proposed actions | 38/43 | 88.4% | 52.3% | 74.4% | 68.6% |
| v5b · same configuration | 23/43 | 53.5% | 35.6% | 53.8% | 48.8% |
| v5c · same configuration | 30/43 | 69.8% | 40.5% | 60.3% | 54.9% |

These are raw development results before spreadsheet validation or human review. Only v5 was repeated. The first v5 run found seven more actions than v1, but the repeats show why I can’t claim a consistent improvement of that size. [More on scoring and limitations](docs/evaluation.md)

## What I learnt

- **A strong first run can hide inconsistent behaviour.** Only 22 of 43 expected actions appeared as actions in all three v5 runs. The same five policy assignments came through as actions, then as notes, then disappeared entirely.
- **The supporting quote matters during review.** One run assigned a sponsorship task to the treasurer even though the quote named the president. I kept approval before notifications so the reviewer can check the proposed recipient against the minutes.
- **The way people write minutes is part of the design.** A heading like “Assigned policy reviews” clarifies what a list of names means without asking volunteers to label every sentence. I wrote [minute-taking guidelines](docs/meeting-minutes.md) and would measure their effect on both missed tasks and time spent writing minutes.

The next question is whether the tracker reduces the president’s workload after accounting for review and corrections. I haven’t measured time savings yet.

## Repository structure

| Area | Files |
| --- | --- |
| Spreadsheet setup, menu and shared helpers | [Setup.gs](src/Setup.gs) · [Code.gs](src/Code.gs) |
| Document import and processing history | [MeetingProcessor.gs](src/MeetingProcessor.gs) |
| Prompt, JSON schema and Groq request | [Prompt.gs](src/Prompt.gs) · [Extraction.gs](src/Extraction.gs) |
| Validation and human review | [Validation.gs](src/Validation.gs) · [Approval.gs](src/Approval.gs) |
| Email delivery and scheduling | [Notifications.gs](src/Notifications.gs) · [Triggers.gs](src/Triggers.gs) |
| Repeatable extraction runs | [Evaluation.gs](src/Evaluation.gs) |

## Try it yourself

### Run the standalone extraction demo

The [fictional meeting walkthrough](examples/walkthrough.md) includes the input and expected behaviour. You can read it without an API key.

1. Create a new [Google Apps Script project](https://script.google.com/) and replace the starter code with [Demo.gs](examples/standalone/Demo.gs).
2. Under **Project Settings → Script Properties**, add `GROQ_API_KEY` with your own key. The demo requires access to `openai/gpt-oss-20b` and uses your API quota.
3. Run `runDemo()`, authorise the external request and open the execution log. Check whether the model separates Jo’s task from Sam’s, preserves the waitlist dependency and leaves out the completed work.

The demo sends fictional content to Groq and logs JSON. It needs no spreadsheet or email access.

### Run the complete workflow

Follow the [spreadsheet setup guide](docs/setup.md) in a fresh project. The full tracker starts in test mode, which redirects email but still writes to the registers. The public setup helper has not been tested against live Google services.

The repository contains fictional examples and aggregate results. Private minutes, member directories, evaluation workbooks and credentials are excluded. When you process a document, its text goes to Groq along with active members’ names and roles.
