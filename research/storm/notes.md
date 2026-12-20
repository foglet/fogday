# STORM field guide: fact check

Post: `know/index.html` (https://fogday.com/know/). Checked 2026-12-20.
Starting point: a 10-page "Field Guide" carousel by @hasantoxr. The post is rewritten in our own words; every claim below was re-checked.

| Claim in post | Verified against | Status |
|---|---|---|
| STORM = Synthesis of Topic Outlines through Retrieval and Multi-perspective Question Asking; Monica Lam's group, Stanford OVAL | paper [1], README [2] | ok |
| Presented at NAACL 2024 | README news 2024/06, ACL Anthology 2024.naacl-long.347 | ok |
| 70,000+ people tried the live research preview | README [2] | ok |
| Two stages: pre-writing (research + outline), writing (article with citations) | README [2] | ok |
| Perspective-guided question asking; simulated writer/expert conversation grounded in web sources | README [2] | ok |
| +25% absolute "organized", +10% "broad coverage" vs outline-driven RAG baseline | arXiv 2402.14207 abstract | ok |
| FreshWiki dataset of recent high-quality Wikipedia articles | paper [1], README | ok |
| Wikipedia editors found it helpful in pre-writing; not publication-ready, needs significant edits | README [2] | ok |
| Expert feedback: source bias transfer, over-association of unrelated facts | arXiv 2402.14207 abstract | ok |
| Co-STORM accepted at EMNLP 2024 main conference | README news 2024/09 | ok |
| 70% prefer Co-STORM over search engine, 78% over RAG chatbot | arXiv 2408.15232 abstract | ok |
| Mind map reduces mental load in long discourse | README [2] | ok |
| `pip install knowledge-storm`; VectorRM for own documents; Bing, You, Brave, DuckDuckGo, Tavily, Google retrievers | README [2] | ok |
| MIT license | LICENSE in repo | ok |

Dropped from the carousel (not verified, so not published): "removing the moderator hurt more than cutting the number of experts".

## Sources
1. Shao et al. 2024, arXiv:2402.14207
2. https://github.com/stanford-oval/storm
3. Jiang et al. 2024, arXiv:2408.15232
