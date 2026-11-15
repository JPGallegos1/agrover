# Verification of `gpt-6-luna` against `gpt-5.4-mini` for RoVertito

Consulted: **2026-11-15 UTC**; time reference recorded during the research: `2026-11-15T05:05:34Z`. Public primary sources were consulted afresh, without relying on model memory. Documentary research; no credentials, paid inference calls or provider project resources were used.

## Result

**Subsequent decision:** the user accepted `gpt-6-luna` as the configurable initial model at the close of round 12. The agreement is recorded in [ADR-0007](../adr/0007-ia-real-sobre-datos-simulados-whatsapp-demostrativo.md); this research's findings remain documentary, with no inference evaluation performed.

**I was able to verify `gpt-6-luna` as the exact identifier of an OpenAI API model.** The official model page, catalog and pricing table agree: **USD 0.10/1M uncached input tokens and USD 0.50/1M output tokens**, for Standard with short context. The `gpt-5.4-mini` page and pricing confirm **USD 0.75 and USD 4.50**, respectively. [O1–O4]

Under the same assumption of 100 queries with 2,000 input tokens and 500 billable output tokens each, Luna costs **USD 0.045**, versus **USD 0.375** for mini: **USD 0.33 saved, or 88%**. This is an arithmetic comparison at equal usage, not a measurement per completed task.

The user's hypothesis is **confirmed for per-token price**. OpenAI also presents Luna as its most efficient model for focused, high-volume tasks, but **I could not verify in the consulted sources a quantified advantage in intelligence, latency or token usage over `gpt-5.4-mini` on comparable Agrover tasks**. It should not be inferred from the generation number. [O1, O3, O7]

## Identity, aliases and lifecycle

- The model page literally states `Model ID: gpt-6-luna`, supports it in Responses and Chat Completions and also lists it as the default snapshot. Its snapshots section contains only `gpt-6-luna`; it offers no separate dated snapshot there. This verifies the documented identifier without guaranteeing that the alias will remain immutable. [O1]
- The catalog recommends it for cost-sensitive, high-volume workloads. It is not presented there as an intermediary-exclusive name or as `gpt-6-luna-preview`. [O3]
- The page distinguishes providers: Amazon Bedrock uses `openai.gpt-6-luna`; Google Cloud is listed in **private preview** with `gpt-6-luna`. That label belongs to the Google Cloud offering described on the page; it must not automatically be applied to OpenAI's direct API. Those providers' prices were not verified. [O1]
- The consulted deprecations page does not announce retirement of `gpt-6-luna` or `gpt-5.4-mini`. It does recommend Luna as a replacement for other models, including `gpt-5-nano`, shutting down on December 11, 2026, and `gpt-5.4-nano`, shutting down on April 1, 2027. **Mini and nano are distinct identifiers.** The absence of a notice applies to this consultation and is not a guarantee of future availability. [O5]
- Neither `GET /v1/models` nor inference was tested: actual availability for a particular account or project remains unverified.

## Comparable pricing

USD per **1,000,000 text tokens**, OpenAI direct API, Standard; Luna with up to 272,000 input tokens per request. [O1, O2, O4]

| Item | `gpt-6-luna` | `gpt-5.4-mini` | Difference at equal token counts |
| --- | ---: | ---: | --- |
| Uncached input | 0.10 | 0.75 | Luna costs 86.67% less; mini costs 7.5 times as much as Luna |
| Cache-read input | 0.01 | 0.075 | Luna costs 86.67% less |
| Output | 0.50 | 4.50 | Luna costs 88.89% less; mini costs 9 times as much as Luna |

Relevant conditions to avoid turning a rate into a universal budget:

- **Luna long context:** more than 272,000 input tokens means USD 0.20 uncached input, USD 0.02 cache reads and USD 0.75 output per million, applied to the entire request. [O1, O4]
- **Luna cache writes:** pricing distinguishes USD 0.125/1M for 30 minutes and USD 0.25/1M for 12 hours with short context. Input is not assumed to be cached, nor are cache writes assumed free. [O4]
- **Processing mode:** Batch and Flex list USD 0.05 input and USD 0.25 output for Luna; Fast lists USD 0.20 and USD 1.00 with short context. The main calculation uses Standard without mixing modes. [O4]
- **Regional processing:** the model pages indicate a 10% surcharge where applicable. [O1, O2]
- **Built-in tools:** pricing lists additional charges, for example web search and file search, as well as tokens depending on the tool. Custom functions querying mission records require accounting for context and model rounds; they must not be confused with OpenAI-hosted web search. [O4, T1]
- **Reasoning:** its tokens are billed as output even when not visible. Luna defaults to `medium`; mini defaults to `none`. A substitution that retains defaults does not necessarily compare the same effort or usage. [O1, O2, O8]
- The prices above are not attributed to a gateway, ChatGPT plan or cloud provider merely because it shares a model name. Pricing notes that cloud platforms have their own billing. [O4]

### Recalculated example

Assumptions: 100 requests, 2,000 uncached input tokens and **500 total billable output tokens** per request; Standard, with no additional images, cache writes, surcharges or tool charges. If the 500 tokens represent only visible text, any other billable tokens generated would need to be added. [O8]

```text
Total input:  100 × 2,000 = 200,000 tokens
Total output: 100 ×   500 =  50,000 tokens

gpt-5.4-mini
  Input:  200,000 / 1,000,000 × 0.75 = USD 0.150
  Output:  50,000 / 1,000,000 × 4.50 = USD 0.225
  Total:                                 USD 0.375
  Per query:                             USD 0.00375

gpt-6-luna
  Input:  200,000 / 1,000,000 × 0.10 = USD 0.020
  Output:  50,000 / 1,000,000 × 0.50 = USD 0.025
  Total:                                 USD 0.045
  Per query:                             USD 0.00045

Savings: 0.375 − 0.045 = USD 0.330
Reduction: (1 − 0.045 / 0.375) × 100 = 88%
Ratio: 0.375 / 0.045 ≈ 8.33
```

The calculations were checked locally. A user query may trigger several model requests when tools are used; resent history, images, retries and reasoning can change both quantities. The example is neither a measured cost nor the demonstration's total cost.

## Documented capabilities

The table uses OpenAI's model pages as the authority on the API, not library metadata as proof of provider availability. [O1, O2]

| Capability | `gpt-6-luna` | `gpt-5.4-mini` |
| --- | --- | --- |
| Inputs | Text and image | Text and image |
| Model's own output | Text | Text |
| Streaming | Yes | Yes |
| Structured outputs | Yes | Yes |
| Function calling | Yes; Responses recommended. Chat Completions requires `reasoning_effort: "none"` | Yes |
| Responses / Chat Completions / Batch | Supported | Supported |
| Context window | 1,050,000 tokens | 400,000 tokens |
| Maximum input | 922,000 tokens | 272,000 tokens |
| Maximum output | 128,000 tokens | 128,000 tokens |
| Reasoning effort | `none`, `low`, default `medium`, `high`, `xhigh`, `max` | Default `none`, `low`, `medium`, `high`, `xhigh` |

Both pages list Responses tools such as web search, file search, image generation, code interpreter, hosted shell, apply patch, skills, computer use, MCP and tool search. The existence of an image-generation tool does not make the model's own output an image or remove that tool's charges or requirements. [O1, O2, O4]

For custom **mission-query** tools, the relevant capability is function calling: the model requests the function and the application retrieves the data. The migration guide specifically confirms that Luna requires Responses to combine reasoning with tools; changing the identifier is not enough if an integration uses Chat Completions with reasoning enabled. [O6, T1]

Image-input support is documented, but does not demonstrate pest-identification accuracy, agronomic interpretation or cost per photograph. This report establishes neither a vision budget nor an Agrover image evaluation.

## TanStack AI: official adapter check

**I was also able to verify Luna in TanStack AI.** The `@tanstack/ai-openai` documentation includes `gpt-6-luna` among the chat models for `openaiText`, documents streaming, tools and structured outputs, and explains that `reasoning: "off"` maps to `effort: "none"` in supported models. [T1]

The official source file `packages/ai-openai/src/model-meta.ts` was also checked, both on `main` and pinned to commit **`1888233ddb501d14b17aa9a5f3497373a0e9242e`** obtained from GitHub's public API. Its `GPT_6_LUNA` block declares: [T2–T4]

- `name: 'gpt-6-luna'`.
- Input `['image', 'text']`, output `['text']`.
- Features `streaming`, `function_calling` and `structured_outputs`.
- Context of 1,050,000 and maximum output of 128,000 tokens.
- Standard input price 0.1, cache 0.01 and output 0.5.
- `reasoning: EFFORT_NONE_LOW_TO_MAX`, including the mapping `off: 'none'`.

This corroborates recognition in the consulted documentation and code. **Neither a published, installed package version nor a running integration was verified**: the Agrover repository consulted contains documents and a glossary. Code on `main` and `latest` documentation may be ahead of a version pinned by an application.

The TanStack page also contains auxiliary names and examples for other activities. This report verifies the direct OpenAI identifier `gpt-6-luna`; it does not automatically turn every library variant or provider identifier into a separate API model. OpenAI sources take precedence for pricing and retirements.

## What “more efficient” means and what remains unmeasured

| Dimension | Evidence from this research | Supported conclusion |
| --- | --- | --- |
| Per-token price | Matching rates in the model page and pricing | Luna is cheaper under the compared conditions |
| Billable tokens per task | No execution; reasoning defaults differ | Whether Luna needs fewer tokens or rounds has not been measured |
| Query latency | No quantitative Luna/mini comparison with equal workload, effort and tools was obtained | I could not verify an advantage in time to first token or total time |
| Intelligence/quality per task | Official qualitative descriptions; no comparable direct evaluation found in the consulted sources | I could not verify that Luna outperforms mini on RoVertito's tasks |
| Cost per accepted task | Calculation only at constant token counts, without success rates or retries | The 88% savings belong to the example, not measured application savings |

OpenAI describes Luna as “Our most efficient model for focused, high-volume tasks,” and its selection guide calls it the most cost-efficient model. Mini's page presents it as a strong mini for coding, computer use and subagents. These are official characterizations, not a direct evaluation of both under identical conditions. The guide itself recommends experimenting with the same inputs and measuring quality and completion time. [O1, O2, O7]

## Implication for Agrover

**`gpt-6-luna` is supported by documentation as a lower-cost-per-token candidate for RoVertito**, ahead of the preliminary mini recommendation in [the previous research](viabilidad-stack-y-modelo-ia.md). This conclusion does not record an implementation or a choice accepted through an ADR.

Its support for functions, streaming and structured outputs fits the agreed objective: **real analysis with TanStack AI and OpenAI over synthetic mission-simulation data**. RoVertito assists the agronomist; findings are not confirmed diagnoses, and the demo does not establish agronomic efficacy. The dashboard's shared source of truth and AI invocation for queries or relevant events are retained. [R1–R3]

For a later evaluation, representative tasks would include querying the relevant run's status through tools, summarizing findings with their records, distinguishing missing or stale data and returning consistent structured output. The same input and tool set would need to be compared with explicit effort settings, recording input/output/reasoning tokens, rounds, retries, latency and response acceptance. That evaluation would support assessing quality and cost per task; **it was not performed in this research**.

## Reproducible query log

All requests were public, unauthenticated GETs. HTTP statuses for the first eight URLs were checked with `curl.exe -sS -L -o NUL -w "HTTP %{http_code} URL %{url_effective}\n" "URL"`; content was read with the web-query tool. HTTP 200 proves page retrieval, not inference availability for an account.

| Consulted documentation URL or endpoint | Observed result |
| --- | --- |
| <https://developers.openai.com/api/docs/models/gpt-6-luna> | HTTP 200; identifier, capabilities and rates verified |
| <https://developers.openai.com/api/docs/models/gpt-5.4-mini> | HTTP 200; reference capabilities and rates verified |
| <https://developers.openai.com/api/docs/models> | HTTP 200; Luna present in the catalog |
| <https://developers.openai.com/api/docs/pricing> | HTTP 200; both model rows and conditions consulted |
| <https://developers.openai.com/api/docs/deprecations> | HTTP 200; notices and replacements reviewed |
| <https://developers.openai.com/llms.txt> | HTTP 200; root index referring to the API index `/api/llms.txt` |
| <https://tanstack.com/ai/latest/docs/adapters/openai> | HTTP 200; adapter documentation including Luna |
| <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts> | HTTP 200; `GPT_6_LUNA` block verified |
| <https://developers.openai.com/api/llms.txt> | HTTP 200; not used as independent proof of the name's presence |
| <https://developers.openai.com/api/docs/guides/latest-model.md> | Content retrieved; function-calling restrictions and migration |
| <https://developers.openai.com/api/docs/guides/model-selection.md> | Content retrieved; qualitative guidance and evaluation |
| <https://developers.openai.com/api/docs/guides/reasoning.md> | Content retrieved; reasoning defaults and billing |
| <https://api.github.com/repos/TanStack/ai/commits/main> | Content retrieved; reference SHA noted above |
| <https://raw.githubusercontent.com/TanStack/ai/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts> | HTTP 200; Luna block verified at a fixed reference |
| <https://raw.githubusercontent.com/TanStack/ai/main/packages/typescript/ai-openai/src/model-meta.ts> | HTTP 404; incorrect tentative path, corrected to `packages/ai-openai` |
| <https://api.github.com/repos/TanStack/ai/contents/packages/typescript/ai-openai/src> | HTTP 404; same incorrect tentative path |
| <https://api.github.com/repos/TanStack/ai/contents/packages> | Content retrieved; enabled locating `packages/ai-openai` |

Minimal reproducible queries in PowerShell 5.1, without auxiliary files or keys:

```powershell
curl.exe -sS -L -o NUL -w "HTTP %{http_code} URL %{url_effective}\n" "https://developers.openai.com/api/docs/models/gpt-6-luna"
curl.exe -sS -L "https://developers.openai.com/api/docs/models/gpt-6-luna.md"
curl.exe -sS -L "https://developers.openai.com/api/docs/pricing.md"
curl.exe -sS -L "https://developers.openai.com/api/docs/deprecations.md"
curl.exe -sS -L "https://raw.githubusercontent.com/TanStack/ai/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts"
100 * (2000 * 0.10 + 500 * 0.50) / 1000000
100 * (2000 * 0.75 + 500 * 4.50) / 1000000
```

The `.md` variants are the alternative format advertised by OpenAI's own pages; the exact URLs actually consulted appear in the log. The 404s from a tentative TanStack path are not interpreted as evidence against the existence of an OpenAI model.

## Primary sources and local references

- **O1 — OpenAI, GPT-6 Luna:** <https://developers.openai.com/api/docs/models/gpt-6-luna>.
- **O2 — OpenAI, GPT-5.4 mini:** <https://developers.openai.com/api/docs/models/gpt-5.4-mini>.
- **O3 — OpenAI, model catalog:** <https://developers.openai.com/api/docs/models>.
- **O4 — OpenAI, Pricing:** <https://developers.openai.com/api/docs/pricing>; Standard, Batch/Flex, Fast and Tools sections.
- **O5 — OpenAI, Deprecations:** <https://developers.openai.com/api/docs/deprecations>; Upcoming deprecations and Migration guidance sections.
- **O6 — OpenAI, Using GPT-6:** <https://developers.openai.com/api/docs/guides/latest-model.md>; Migration quickstart / Tool calling.
- **O7 — OpenAI, Model selection:** <https://developers.openai.com/api/docs/guides/model-selection.md>; How to think about models and reasoning effort / Experiment.
- **O8 — OpenAI, Reasoning models:** <https://developers.openai.com/api/docs/guides/reasoning.md>; Reasoning mode, How reasoning works and Controlling costs.
- **O9 — OpenAI, root documentation index:** <https://developers.openai.com/llms.txt>.
- **T1 — TanStack AI, OpenAI adapter:** <https://tanstack.com/ai/latest/docs/adapters/openai>; Stream a chat, Provider tools, Reasoning and Models.
- **T2 — TanStack AI, metadata on `main`:** <https://raw.githubusercontent.com/TanStack/ai/main/packages/ai-openai/src/model-meta.ts>.
- **T3 — TanStack AI, pinned metadata:** <https://github.com/TanStack/ai/blob/1888233ddb501d14b17aa9a5f3497373a0e9242e/packages/ai-openai/src/model-meta.ts#L2406-L2444>.
- **T4 — GitHub, official repository reference commit:** <https://api.github.com/repos/TanStack/ai/commits/main>; observed SHA `1888233ddb501d14b17aa9a5f3497373a0e9242e`.
- **R1 — Agrover glossary:** [RoVertito, finding and simulated demonstration](../../GLOSSARY.md).
- **R2 — ADR-0007:** [Real AI over simulated data and demonstration WhatsApp](../adr/0007-ia-real-sobre-datos-simulados-whatsapp-demostrativo.md).
- **R3 — ADR-0008:** [Canonical state, persistence and event-driven AI](../adr/0008-estado-canonico-dashboard-persistencia-ia-por-eventos.md).

Pages and prices may change. Pinned metadata preserves the adapter reference but does not freeze OpenAI's offering or rates. Access for a specific account, the package version that would be installed and both models' actual performance in Agrover remain unverified.
