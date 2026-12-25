# Meeting action tracker

A Google Apps Script project for tracking volunteer committee work. It extracts outstanding tasks, future decisions and reusable planning notes from meeting minutes.

As a volunteer treasurer, I saw how much time the president spent following up after weekly meetings. I built a workflow to collect commitments in one place and send each person a consolidated email.

**[Try a fictional meeting](examples/walkthrough.md) · [Install the tracker](docs/setup.md) · [Read the evaluation](docs/evaluation.md)**

The full [spreadsheet-bound application](src/) includes approval, notifications, time-based reminders and a resumable evaluation runner. A separate [standalone demo](examples/standalone/Demo.gs) runs without spreadsheet or email access. All sample records are fictional.

## From minutes to reminders

```mermaid
flowchart TD
  A[Google Docs minutes] --> B[Apps Script and Groq]
  B --> C[Validate structured output]
  C --> D[Review actions and follow-ups]
  D --> E[Action register]
  D --> F[Weekly follow-ups]
  E --> G[Email reminders]
  C --> H[Notes by topic]
```

## Evaluation and prompt refinement

**I prioritised recall because a missed responsibility can go unnoticed until a deadline passes.** A reviewer can usually dismiss an extra suggestion in seconds. Sending a reminder to the wrong person carries a different cost, so I also checked owner accuracy separately.

I built a manually reviewed golden set from four development meetings, with 43 actions, 12 follow-ups and 23 notes. Across five prompt versions, I used missed items and false positives to refine how the model handled shorthand assignments, completed work and deferred decisions. I also removed real assignments from a prompt example after the model copied them into an unrelated meeting.

I tracked precision, recall and F1, then added F2 to give recall more weight. Action recall measures how many of the 43 expected responsibilities the model returned as actions. Overall scores cover all 78 expected records.

| Development run | Actions found | Action recall | Overall recall | Overall F2 |
| --- | ---: | ---: | ---: | ---: |
| v1 · baseline | 31/43 | 72.1% | 59.0% | 58.4% |
| v5 · first run | 38/43 | 88.4% | 74.4% | 68.6% |
| v5b · repeat | 23/43 | 53.5% | 53.8% | 48.8% |
| v5c · repeat | 30/43 | 69.8% | 60.3% | 54.9% |

## What I learned

The first v5 run found seven more actions than the baseline. When I repeated v5 with the same inputs and settings, **only 22 of the 43 expected actions appeared in all three runs**. I ran v1 only once, so the comparison cannot establish a consistent improvement from prompt changes alone.

One run assigned a task to someone other than the person named in the supporting quote. I kept human review before notifications and proposed [minute-taking conventions](docs/meeting-minutes.md) to make responsibility clearer. The effect of those conventions remains unmeasured.

Read the [evaluation and scoring decisions](docs/evaluation.md).

## Run the extraction demo

1. Create a separate project at [Google Apps Script](https://script.google.com/). Replace the starter code in Code.gs with [Demo.gs](examples/standalone/Demo.gs).
2. In Project Settings, add a script property named `GROQ_API_KEY` with your own Groq API key. Keep the key out of source control.
3. Run `runDemo` and authorise the external request. This uses your Groq quota. Inspect the execution log and compare the result with the [walkthrough](examples/walkthrough.md).

The demo adapts the saved v5 prompt, schema and request code. It uses a generic committee description, a fictional directory and a fixed date. The original model ID is `openai/gpt-oss-20b`. Running the demo requires access to that model. This example illustrates extraction only. It does not reproduce the private evaluation.

## Where to look in the code

| Component | Responsibility |
| --- | --- |
| [Setup](src/Setup.gs) and [shared helpers](src/Code.gs) | Create registers, read settings and add the spreadsheet menu |
| [Prompt](src/Prompt.gs) and [extractor](src/Extraction.gs) | Supply the meeting context, request structured JSON and handle API errors |
| [Processing](src/MeetingProcessor.gs) and [validation](src/Validation.gs) | Check document history, prepare review rows, validate note quotations and apply default deadlines |
| [Approval](src/Approval.gs) | Record decisions and move approved items to the appropriate register |
| [Notifications](src/Notifications.gs) and [triggers](src/Triggers.gs) | Group task notifications by recipient, check deadlines and send Tuesday follow-ups |
| [Evaluation](src/Evaluation.gs) | Snapshot the configuration, cache results and resume interrupted runs |

## Limits

A matching quotation can still be paired with the wrong person. Review the task, email and source together. Shared and unmatched owners need manual routing. The development evaluation measures raw extraction before review. The public setup helper uses fictional data and has not been exercised against live Google services.
