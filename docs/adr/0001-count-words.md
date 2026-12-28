# 1. Judge with thirteen clues, not with a neural network

**Status:** accepted, December 2026

## The question

A claim and a page are given. Does the page support the claim fully, partly, or not at all? It has to work for every visitor, without a key.

## What was compared

All were measured on the same 1,097 links that people had judged. The number is the area under the curve: 0.5 is guessing, 1 is perfect.

| Method | Download | Full support | Any support |
| --- | --- | --- | --- |
| Meaning of sentences (MiniLM) | 23 MB | 0.720 | 0.779 |
| Trained on logic (DeBERTa, small, MNLI, FEVER, ANLI) | 87 MB | 0.799 | 0.790 |
| Trained on logic (DeBERTa, small, NLI) | 87 MB | 0.806 | 0.799 |
| Share of rare words | none | 0.844 | 0.845 |
| The best network and the rare words together | 87 MB | 0.847 | 0.849 |
| **Thirteen clues, logistic regression** | **none** | **0.852** | **0.861** |
| The same clues, boosted trees | none | 0.853 | 0.862 |

The networks needed 70 to 115 ms for each pair of claim and passage. The clues need under 3 ms for a whole page.

This was a surprise. A likely reason is that these answers mostly copy words from their pages. The networks were small, squeezed to 8 bits, and not trained for this task. Large ones may well be better.

## Decision

Thirteen clues with logistic regression. Boosted trees win nothing that can be noticed, and are harder to explain.

One rule was added later: a claim never holds when one of its names or numbers is missing. It was chosen on the development set.

| Not supported by people | Holds | Loose | Came off |
| --- | --- | --- | --- |
| Without the rule | 15% | 9% | 77% |
| With the rule | 13% | 10% | 77% |

Fully supported links that hold went from 76% to 73%.

Claude is offered as a second opinion with the visitor's own key. It understands meaning, but it costs money. It was not measured here.

## Consequences

- No download, no cost, and the same result every time.
- Every verdict can be explained: these words, this passage, this missing number.
- Twisted sentences with the same words can hold. The site says this next to every result.
- The judge only knows English.
