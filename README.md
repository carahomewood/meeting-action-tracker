# Meeting action tracker

A Google Apps Script project for tracking volunteer committee work. It extracts outstanding tasks, future decisions and reusable planning notes from meeting minutes.

As a volunteer treasurer, I saw how much time the president spent following up after weekly meetings. I built a workflow to collect commitments in one place and send each person a consolidated email.

**Try the [fictional meeting](examples/walkthrough.md)** or inspect the [Apps Script extractor](src/Code.gs). The public demo sends one fictional meeting to Groq and logs structured JSON. The live spreadsheet, email workflow and private meeting records are excluded.

## How the committee workflow works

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

## What I learned

The same prompt found 38, 23 and 30 of 43 expected actions across three runs on four development meetings. Only **22 actions appeared in all three runs**. One wrong assignment even contradicted the person named in the supporting quote.

I kept human review before notifications and proposed [minute-taking conventions](docs/meeting-minutes.md) to make responsibility clearer. The effect of those conventions remains unmeasured.

Read the [evaluation and scoring decisions](docs/evaluation.md).

## Run the extraction demo

1. Create a separate project at [Google Apps Script](https://script.google.com/). Replace the starter code in Code.gs with [src/Code.gs](src/Code.gs).
2. In Project Settings, add a script property named `GROQ_API_KEY` with your own Groq API key. Keep the key out of source control.
3. Run `runDemo` and authorise the external request. This uses your Groq quota. Inspect the execution log and compare the result with the [walkthrough](examples/walkthrough.md).

The demo adapts the saved v5 prompt, schema and request code. It uses a generic committee description, a fictional directory and a fixed date. The original model ID is `openai/gpt-oss-20b`. Running the demo requires access to that model. This example illustrates extraction only. It does not reproduce the private evaluation.
