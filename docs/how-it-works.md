# How it works

## 1. Read the answer

Assistants write links in many ways. The parser finds the marks, takes them out of the text, and connects each sentence with its sources. A mark after the full stop belongs to the sentence before it.

## 2. Open the page

A browser may not read other websites, so a small server does it. It finds the article in the page, and keeps the rows and cells of tables apart. It also reads PDF and plain text.

If the page is gone, it asks the Internet Archive. There are three cases: a copy exists and is read instead, the page once existed, or nobody has ever seen it. The last one is typical for an invented link, but it is no proof. The archive does not know every page.

Some websites do not let programs in. Then the site says so, and you can paste the text of the page yourself.

## 3. Find the passage

The page is cut into short passages, one starting at every sentence. Each word of the claim counts more when it is rare on this page. The passage with the most rare words wins.

## 4. Judge

Thirteen clues are measured, for example: how many words, word pairs, names and numbers of the claim are in the passage, or on the page. Two small models (logistic regression) turn them into two chances: does the page support *all* of the claim, and does it support *any* of it? They learned from 8,834 links that people had judged.

One rule stands above them: a claim never holds when one of its names or numbers is nowhere on the page.

## 5. A second opinion

Claude reads the page with your own key, and must copy the sentence that decides. If this sentence is not on the page, character by character, the opinion is thrown away. The key stays in the memory of the tab.

## Questions that people ask

**Why not only use a language model?** It costs money for every visitor and needs a key, so most people would never try it. Counting words is free, fast, private and easy to explain. The model is there for those who want it. How much better it is was **not** measured here.

**Where does the rule about names come from?** A test failed. The card said "the page seems to say this" and, below, "nowhere on the page: Mars". The rule was then tried on the development set, and only after that measured on the test set. Fewer good links hold (73% instead of 76%), but also fewer bad ones (13% instead of 15%).

**What is the hardest part?** Partial support. People often disagree about it themselves, and half of these links come off.

**Will it work for the assistants of today?** The answers in the data are from 2023, in English, from four search engines. The parser knows today's formats, but the numbers were only measured there.

**Is it dangerous to let a server open any address?** Yes, if done carelessly. See [the security notes](architecture.md#security).

**What would you do next?** Collect judgements of answers from this year, and measure Claude on the same 1,097 links.
