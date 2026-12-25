# A fictional meeting

The demo sends this text to Groq with a meeting date of 1 May 2027.

```text
Regional tournament planning
School entries
Jo emailed last year's results to schools.
Jo will email the entry form by 9 May 2027 and Sam will collect replies.
Once the venue confirms capacity, revisit whether to open a waitlist.

Assigned reviews
Travel expenses - Jo/Sam
Volunteer induction - Lee

Venue access
Last year the lift was locked until the caretaker arrived. For future events, check that step-free access is available from registration time.
```

## What to check in the response

| Passage | Expected interpretation |
| --- | --- |
| Last year's results | Already sent. No new task. |
| Entry form | Jo sends it by 2027-05-09. |
| Replies | Sam collects them. The date belongs to Jo's task. |
| Waitlist | Revisit once capacity is confirmed. |
| Travel expenses | Jo and Sam share one review. |
| Volunteer induction | Lee owns this review. |
| Lift access | Keep the step-free access recommendation under Regionals/convenors. |

These are intended outcomes for manual review. Model responses can vary. Check each source quotation against the input and check who owns the work before relying on the output.
