# Evaluating the meeting tracker

I labelled four development meetings with 43 actions, 12 follow-ups and 23 notes. The reference sheet also contains 40 selected negative examples. A fifth meeting was reserved for a later holdout check.

## Repeatability

I tried five prompt versions, then ran v5 three times in total. The saved configurations agreed on the model, prompt, extractor, schema and document references. The run label changed.

| Run | Actions found | Action precision | Action recall | Overall recall | Overall F2 |
| --- | ---: | ---: | ---: | ---: | ---: |
| v5 | 38/43 | 69.1% | 88.4% | 74.4% | 68.6% |
| v5b | 23/43 | 65.7% | 53.5% | 53.8% | 48.8% |
| v5c | 30/43 | 65.2% | 69.8% | 60.3% | 54.9% |

Of 43 expected actions, 22 appeared in every run, nine in two runs, seven in one and five in none. Of the 22 consistent detections, 20 had the expected owner set every time, including correct blanks.

## How I scored it

The AI-assisted review matched predictions by meeting, type and core intent before application filtering. Each prediction and reference item could be matched once. I evaluated owners separately. F2 weights recall more heavily than precision because missed responsibilities can get lost entirely.

A single responsibility split into four valid steps earns one match and three extras under this rule. I also checked functional coverage manually, allowing split steps and work preserved in other categories. This found 39, 33 and 31 of 43 responsibilities respectively. A task saved only as a note remains visible but cannot trigger the intended reminder.

## Limitations and next experiment

The sample is small. Some reference labels overlap, and strict precision penalises useful suggestions. The early prompt contained real examples from the development set, making the initial baseline particularly hard to interpret. The three runs measure variability on familiar inputs. They do not establish production accuracy or time saved.

Next I would compare original and clarified minutes with repeated runs, then pilot the conventions on new meetings. I would track writing time, missed tasks and incorrect recipients together. Private minutes, raw predictions, committee directories and credentials are excluded from this repository.
