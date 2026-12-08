# Chat model probe history

Model counts, limits, and tool results below describe the dated probes or Pi versions. See the [chat model guide](chat-model-notes.md) for the current catalog report, access troubleshooting, and watchlist.

## Hosted retirement audit 2026-11-30

The audit sent one chat request per model with a four-token cap and a 30-second deadline. Of 19, eight returned HTTP 200, eight returned HTTP 410, and three timed out. A second request confirmed each 410 named the exact model and a past end-of-life date. NVIDIA also marked the playground deprecated. [DiffusionGemma playground](https://build.nvidia.com/google/diffusiongemma-26b-a4b-it/playground)

| Model ID | Audit result |
|---|---|
| `deepseek-ai/deepseek-v4.1-flash` | 410, end of life 2026-11-16 08:00 UTC |
| `google/diffusiongemma-26b-a4b-it` | 410, end of life 2026-11-12 09:00 UTC |
| `google/gemma-4-31b-it` | 410, end of life 2026-11-24 09:00 UTC |
| `meta/llama-3.2-11b-vision-instruct` | 410, end of life 2026-11-05 09:00 UTC |
| `meta/llama-3.2-90b-vision-instruct` | 410, end of life 2026-11-16 09:00 UTC |
| `meta/muse-glimmer-30b` | 410, end of life 2026-11-24 09:00 UTC |
| `minimaxai/minimax-m3.1-flash` | Inconclusive, 30-second deadline |
| `mistralai/mistral-large-4-1t-a52b` | 200 |
| `moonshotai/kimi-k3.1-pro` | Inconclusive, 30-second deadline |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | 200 |
| `nvidia/nemotron-3-super-120b-a12b` | 410, end of life 2026-10-03 09:00 UTC |
| `nvidia/nemotron-3-ultra-550b-a55b` | 200 |
| `nvidia/nemotron-3.5-bolt-e4b` | 200 |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | 200 |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | 200 |
| `openai/gpt-oss-20b` | 410, end of life 2026-11-18 08:00 UTC |
| `poolside/laguna-xs-2.1` | 200 |
| `stepfun-ai/step-5-preview` | 200 |
| `z-ai/glm-5.3-flash` | Inconclusive, 30-second deadline |

Version 1.22.1 excluded the eight confirmed IDs and regenerated the catalog with `--prune-retired`. It registered 11 chat models and two image models. Each 200 proves only that the route answered the short probe.

### Low-effort follow-up

The same day, each inconclusive model received a non-streaming request with `reasoning_effort: "low"`, a four-token cap, and a five-minute deadline.

| Model ID | Hosted follow-up | Elapsed |
|---|---|---:|
| `minimaxai/minimax-m3.1-flash` | HTTP 200 | 86.7 s |
| `moonshotai/kimi-k3.1-pro` | HTTP 200 | 180.0 s |
| `z-ai/glm-5.3-flash` | Inconclusive, client deadline | 300.0 s |

All three stayed registered and still had public free-endpoint listings. A speed comparison would need a matched default-effort request.

[MiniMax](https://build.nvidia.com/minimaxai/minimax-m3.1-flash) · [Kimi](https://build.nvidia.com/moonshotai/kimi-k3_1-pro) · [GLM](https://build.nvidia.com/z-ai/glm-5-3-flash)

## NVIDIA API reference moved to the build pages (2026-11-22)

The regenerated 2026-11-18 Build pages added `apireference` and `apireference.md` with an `updated` timestamp. The scraper checked ReadMe first, then Build. ReadMe returned HTTP 404 for `minimaxai-minimax-m3.1-flash` and used an `nvidia-` slug for DeepSeek V4.1 Flash that the scraper did not derive.

Kimi K3.1 Pro's Build schema lists `low`, `high`, and `max` with `low` as default. ReadMe lists `medium` too. With `max_tokens: 16`, a streaming `medium` request returned HTTP 200 after 254 seconds with separate `reasoning_content`. A matched `low` request took 228 seconds. The results confirm `medium` admission and leave the latency cause open.

Mistral Large 4's Build schema lists `none` and `high`, while hosted probes accepted `low`, `medium`, and `high`. Muse Glimmer's page used Inkling's effort description. Verify published effort options against the hosted request before changing what Pi exposes.

## Kimi K3.1 Pro (2026-11-19)

Version 1.21.0 registered `moonshotai/kimi-k3.1-pro` with a 1,048,576-token context and a 65,536-token `max_tokens` ceiling. Pi sends `low`, `medium`, `high`, and `max` at the top level, serializes image input, and keeps assistant `reasoning_content` on continuation. [Model card](https://build.nvidia.com/moonshotai/kimi-k3_1-pro/modelcard) · [API reference](https://build.nvidia.com/moonshotai/kimi-k3_1-pro/apireference)

The authenticated `/v1/models` catalog listed the ID. A non-streaming request hit a 30-second timeout, and streaming at the documented cap hit a 65-second timeout. Streaming at 16,384 tokens and low effort returned HTTP 200 after about 89 seconds, then sent text, separate reasoning, and `[DONE]`. The different streaming deadlines leave the effect of output caps on latency unresolved. These probes left full context and output lengths, hosted images and tools, and `high` and `max` unverified. [Build example](https://build.nvidia.com/moonshotai/kimi-k3_1-pro/build)

All 14 suites passed on Pi 1.5.2, including stubbed serialization and replay. The 1.21.0 deployment matched 18 development file hashes. `pi --list-models` showed the model under `nvidia-nim`.

## Fallback ladder review 2026-11-05

Version 1.20.1 restored `xhigh` to the rank list in `models/registry.ts`. The regression cases cover its old mapping to `max` in `[low, medium, high, xhigh, max]`, to `high` without `max`, and to `undefined` for `[xhigh]`. MiniMax used an explicit map. Muse Glimmer and GPT-OSS used the fallback without declaring `xhigh`. The generator's `buildExactThinkingLevelMap` already handled it.

All 14 suites passed on Pi 1.5.0. The fix preserved all 18 registered configurations and the package dry run listed 29 files.

## Hosted thinking and retirement audit 2026-11-03

Version 1.20.0 registered 18 chat and two image models. Mistral Large 4 was already registered and remained the newest public chat model. The authenticated /v1/models catalog listed 85 IDs, including older models, specialized services, and account-gated routes.

Step 5 Preview gained low, medium, and high based on the guide and published chat_template.jinja, which consumes reasoning_effort. Low and high worked both at the top level and in the template. Medium timed out, so its support came from the vendor docs. The NVIDIA reference omitted the selector. The gateway enum alone left minimal, xhigh, and max unverified. With enable_thinking=false the model produced inline think tags. [StepFun guide](https://platform.stepfun.ai/docs/en/guides/models/step-5-preview)

MiniMax M3.1 Flash kept low, medium, high, xhigh, and max, a 1,000,000-token context trial, and a 65,536-token output allowance. Low and medium returned HTTP 200 on the first prompt. High, xhigh, and max succeeded on a second bounded prompt after a timeout and rate limits. Top-level none and template enable_thinking=false still returned separate reasoning.

Installed Pi serialization and hosted probes admitted Nano Omni off/on, Ultra off/on, Lightning off/low-effort/on, Super VL off/low/high, Bolt off/on, and Laguna off/on. Mistral low and medium worked, and high timed out. Older minimal, medium, and xhigh labels sometimes mapped to the same control. Easy prompts sometimes emitted no reasoning at enabled settings. The probes did not measure relative depth.

Timeouts and routing errors left DeepSeek, Gemma 4, Muse Glimmer, GPT-OSS, and GLM-5.3 Flash inconclusive. DiffusionGemma answered the short probe and timed out on longer thinking probes. The extension kept the existing controls for these models. GLM-5.3 returned HTTP 410 with retirement wording, so its row was removed and its ID excluded on refresh.

The availability sweep sent one tiny request per chat model with a 12-second deadline. Thinking probes used synthetic arithmetic, 1,024 tokens, and 15 seconds. Focused follow-ups used 2,048 tokens and 25 seconds. The probes used default sampling and no retries, and retained neither user content nor raw reasoning.

| Model | Availability observation |
|---|---|
| google/diffusiongemma-26b-a4b-it | responding (HTTP 200) |
| deepseek-ai/deepseek-v4.1-flash | inconclusive |
| meta/llama-3.2-11b-vision-instruct | inconclusive (HTTP 404) |
| google/gemma-4-31b-it | inconclusive |
| meta/llama-3.2-90b-vision-instruct | inconclusive |
| meta/muse-glimmer-30b | inconclusive |
| minimaxai/minimax-m3.1-flash | responding (HTTP 200) |
| mistralai/mistral-large-4-1t-a52b | responding (HTTP 200) |
| nvidia/nemotron-3-super-120b-a12b | inconclusive (HTTP 404) |
| nvidia/nemotron-3-nano-omni-30b-a3b-reasoning | responding (HTTP 200) |
| nvidia/nemotron-3.5-bolt-e4b | responding (HTTP 200) |
| nvidia/nemotron-3-ultra-550b-a55b | responding (HTTP 200) |
| nvidia/nemotron-3.5-lightning-30b-a3b | responding (HTTP 200) |
| nvidia/nemotron-3.5-super-vl-120b-a12b | responding (HTTP 200) |
| poolside/laguna-xs-2.1 | responding (HTTP 200) |
| openai/gpt-oss-20b | inconclusive |
| z-ai/glm-5.3 | retired (HTTP 410) |
| stepfun-ai/step-5-preview | responding (HTTP 200) |
| z-ai/glm-5.3-flash | inconclusive |

To repeat the sweep, use npm run audit:retirements. For the installed-Pi fixtures, set PI_NODE_MODULES=E:/Munka/Node/Tools/node_modules and run npm test, npm run test:pi-images, and npm run test:pi-chat. The integration fixture covers Pi 1.5 rounding fractional integer tool arguments and older versions rejecting them. Long-context and output capacity and other tool combinations remained unmeasured.

Pi's visible settings in this snapshot. Several labels mapped to the same hosted control.

| Registered chat model | Visible thinking labels |
|---|---|
| deepseek-ai/deepseek-v4.1-flash | off / high / max |
| google/diffusiongemma-26b-a4b-it | off / minimal / low / medium / high |
| google/gemma-4-31b-it | off / minimal / low / medium / high |
| meta/llama-3.2-11b-vision-instruct | off |
| meta/llama-3.2-90b-vision-instruct | off |
| meta/muse-glimmer-30b | off / minimal / low / medium / high / xhigh / max |
| minimaxai/minimax-m3.1-flash | low / medium / high / xhigh / max |
| mistralai/mistral-large-4-1t-a52b | low / medium / high |
| nvidia/nemotron-3-nano-omni-30b-a3b-reasoning | off / minimal / low / medium / high |
| nvidia/nemotron-3-super-120b-a12b | off / minimal / low / medium / high / xhigh |
| nvidia/nemotron-3-ultra-550b-a55b | off / minimal / low / medium / high / xhigh |
| nvidia/nemotron-3.5-bolt-e4b | off / high |
| nvidia/nemotron-3.5-lightning-30b-a3b | off / minimal / low / medium / high / xhigh |
| nvidia/nemotron-3.5-super-vl-120b-a12b | off / low / high |
| openai/gpt-oss-20b | minimal / low / medium / high / xhigh |
| poolside/laguna-xs-2.1 | off / minimal / low / medium / high |
| stepfun-ai/step-5-preview | low / medium / high |
| z-ai/glm-5.3-flash | low / high / max |

All 14 suites passed on Pi 1.5.0, including Step effort serialization, reasoning replay, caller caps, sampling omission, and retirement filtering. The refresh changed Step metadata, removed GLM-5.3, and kept the earlier Mistral addition. Step medium also timed out in a 25-second follow-up.

## Mistral Large 4 (2026-10-30)

NVIDIA listed `mistralai/mistral-large-4-1t-a52b` on 2026-10-29. Version 1.19.0 generated its row and preserved the others, bringing the picker to 19 chat models and two image models.

| Field | Registered value | Evidence |
|---|---|---|
| Input | text, image | Hosted card and live image request |
| Hosted context | 262,144 | Build card; the API reference and vendor card describe a 1M combined window |
| Output allowance | 131,072 | 262,144 is the published `max_tokens` maximum and was admitted; the API default is 4,096 |
| Reasoning control | low / medium / high; high default, no off mode | Vendor documentation plus live probes |
| Response field | separate `reasoning_content` | Live probes and streaming test |

On 2026-10-30, `low`, `medium`, and `high` returned HTTP 200 with separate `reasoning_content`. `none` and `max` returned HTTP 400. A request without an explicit effort also reasoned, matching the vendor's high default. Pi exposes the three admitted efforts and hides `off`, `minimal`, `xhigh`, and `max`.

Both `max_tokens: 262144` and `max_tokens: 131072` were admitted. The extension sets 131,072 to leave input room in the documented hosted 262,144-token context. The API reference and vendor card describe a 1M combined window. Requests above 262,144 and full-length generation remain untested.

The Mistral Large 4 family precedes the legacy `mistralai/*` rule. It uses top-level `reasoning_effort`, replays assistant reasoning, and sets `requiresToolResultName`. Sampling uses server defaults unless the caller overrides them. The streaming probe emitted 21 chunks and stopped normally. The endpoint accepted a PNG data URL and replayed reasoning, emitted a forced `record_number` call, and accepted its tool result. Structured output support is documented.

[Hosted card](https://build.nvidia.com/mistralai/mistral-large-4-1t-a52b) · [API reference](https://docs.api.nvidia.com/nim/reference/mistralai-mistral-large-4-1t-a52b-infer) · [Vendor model card](https://docs.mistral.ai/models/mistral-large-4-0)

## MiniMax context trial 2026-10-25

Version 1.18.1 registers a 1,000,000-token context for the user's MiniMax trial, following the model card and delaying Pi compaction past the original 262,144 setting. The generator preserves it. NVIDIA's hosted listing advertised 262,144, and no larger request was tested. The output allowance stays at 65,536 with server-default sampling.

## Model additions 2026-10-25

Version 1.18.0 added two rows with the metadata generator and kept the existing 52. The picker showed 18 chat models and two image models.

| Model and public ID | Pi inputs | Hosted context | Extension output allowance | Thinking control |
|---|---|---:|---:|---|
| MiniMax M3.1 Flash, `minimaxai/minimax-m3.1-flash` | Text, image | 262,144 | 65,536 | low / medium / high / xhigh / max |
| Nemotron 3.5 Bolt E4B, `nvidia/nemotron-3.5-bolt-e4b` | Text | 65,536 | 32,768 | off / on (Pi high) |

MiniMax registered the hosted 262,144-token context in 1.18.0. The family card lists up to 1M, which 1.18.1 used for the context trial. The request schema capped completions at 65,536. Each of the card's five efforts returned HTTP 200 with top-level `reasoning_effort`, which the hosted schema omitted. Some simple prompts emitted no separate `reasoning_content`. The requests established admission and left relative depth unmeasured. Pi exposed the five efforts without off or minimal. [MiniMax family card](https://build.nvidia.com/minimaxai/minimax-m3.1-flash/modelcard)

Bolt's public ID and the documented standalone `stg/` ID both returned HTTP 200 with the public ID on the same short off-mode prompt. The extension uses the public `/v1/models` ID directly. Its schema allows 65,536 output tokens, equal to its combined context. The generator uses a 32,768-token allowance. With `chat_template_kwargs.enable_thinking=false` it returned zero reasoning characters. True returned a separate trace. The Bolt family selects Pi's native boolean serializer and skips the generic Nemotron reasoning budget. [Bolt API reference](https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-bolt-e4b-infer)

With installed Pi 1.4.0, both models streamed reasoning and text and completed a forced `record_number(value=7)` call, synthetic tool result, and final answer. The dummy tool had no external effects. MiniMax identified red in an in-memory 64x64 PNG. The hosted API documented video, while Pi registered text and image input. These tests covered a single tool schema and short workflows.

An exploratory MiniMax template-low request returned 429 and an invalid top-level effort returned 400. The extension uses the verified top-level effort. The probes used synthetic prompts, default sampling, and no retries. They retained no credentials, raw reasoning, user images, artifacts, or backup files. Short requests left full-length output untested. The serializer replays reasoning, with its effect on quality unmeasured.

Nemotron 3.5 Parse, Rerank 8B, Embed 1B, and Embed 8B use dedicated parsing, reranking, or embedding APIs. They stayed outside the chat picker and can be called through dedicated adapters or tools.

## Output budgets and Pi 1.3.0 comparison 2026-10-21

Version 1.17.1 increased Step 5 Preview's allowance from 4,096 to 131,072 and Llama 3.2 11B Vision's from 4,096 to 8,192. Both accepted short `Reply only OK.` prompts on `https://integrate.api.nvidia.com/v1/chat/completions` with a 25-second deadline, default sampling, and no retries. Step returned HTTP 200 in 1.23 seconds, and Llama in 0.58 seconds. This tested allowance admission. The generator changed only those rows.

[Step's hosted reference](https://docs.api.nvidia.com/nim/reference/stepfun-ai-step-5-preview-infer)
publishes a 4,096 default and a 1,048,576 parameter maximum across the combined
context. Its always-on reasoning can consume a small allowance before the
answer. The extension's 131,072 is a chosen operating budget, not a new claim
about NVIDIA's maximum. [Llama 11B's reference](https://docs.api.nvidia.com/nim/reference/meta-llama-3_2-11b-vision-instruct-infer)
publishes an 8,192 maximum on the model-specific endpoint; the shared-route
check confirms that the extension can use this allowance too.

The installed `@earendil-works/pi-ai` and `pi-coding-agent` versions were both
**1.3.0**. The built-in `nvidia` provider reads generated catalog data from
`dist/providers/data/nvidia.json`, rather than querying NVIDIA for current
limits during a request. Its catalog contains 20 chat models: 13 shared with
this extension, seven built-in-only and three extension-only. Counts describe
this installed snapshot, not all current upstream releases.

| Model | Built-in Pi 1.3.0 output allowance | Extension 1.17.1 |
|---|---:|---:|
| Step 5 Preview | Absent | 131,072 |
| Llama 3.2 11B Vision | 4,096 | 8,192 |
| Llama 3.2 90B Vision | 8,192 | 8,192 |
| Nemotron 3.5 Super VL | 8,192 | 131,072 |
| Nemotron 3.5 Lightning | 262,144 | 32,768 |
| Nemotron 3 Ultra | 65,536 | 32,768 |
| GPT-OSS 20B | 32,768 | 4,096 |
| DeepSeek V4.1 Flash | 384,000 | 262,144 |
| Muse Glimmer 30B | 131,072 | 131,072 |

Both providers used Pi's `openai-completions`. For `completeSimple` and `streamSimple`, `buildBaseOptions` took `options.maxTokens ?? model.maxTokens` and clamped it to context minus estimated input and a 4,096-token reserve. The serializer sent `max_tokens`. An explicit caller cap could exceed the catalog allowance if it fit the remaining context. NVIDIA enforced the actual endpoint limit. A low-level streaming call could bypass the simple-options clamp.

Super VL's bundled context was 1,048,576 and its hosted build advertised 262,144. The extension used 262,144. Muse Glimmer's Build schema and API reference disagreed on maximum output, so its existing allowance stayed pending a hosted check.

The serializer forwarded explicit temperature, top-p, and other sampling settings. When caller and model left them unset, NVIDIA picked the defaults. This allowed parameter-control extensions to supply their own settings. The allowance change kept Nemotron's fixed reasoning budget.

The table used installed Pi 1.3.0. The upstream links follow the moving `main` branch.

- [NVIDIA provider registration](https://github.com/earendil-works/pi/blob/main/packages/ai/src/providers/nvidia.ts)
- [Generated NVIDIA catalog loader](https://github.com/earendil-works/pi/blob/main/packages/ai/src/providers/nvidia.models.ts)
- [Simple request options and context clamping](https://github.com/earendil-works/pi/blob/main/packages/ai/src/api/simple-options.ts)

The October 17 record below predates the 1.17.1 increase to Step 5's 4,096-token budget.

## Catalog audit 2026-10-17

Version 1.15.0 keeps 16 chat models: add Step 5 Preview and Nemotron 3.5 Super
VL, remove Mistral Nemotron and Kimi K3. An outage, timeout, missing account
entitlement, or generic 404 is **inconclusive**, never retirement evidence.
The existing-model sweep made one 4-token request per model with a 30-second
timeout and no retries. Four responded, two explicitly retired, ten were
inconclusive. These observations do not prove full conversation, tools or vision.

| Existing model | Observation | Action |
|---|---|---|
| DeepSeek V4.1 Flash | 30 s timeout | Keep |
| DiffusionGemma | HTTP 200 | Keep |
| Gemma 4 31B | 30 s timeout | Keep |
| Llama 3.2 11B Vision | HTTP 200 | Keep |
| Llama 3.2 90B Vision | 30 s timeout | Keep |
| Muse Glimmer | 30 s timeout | Keep |
| Mistral Nemotron | Explicit HTTP 410; card notice September 27, unsupported after September 28 | Remove |
| Kimi K3 | Explicit HTTP 410; card notice October 14, unsupported after October 15 | Remove |
| Nemotron 3 Nano Omni | HTTP 503 | Keep |
| Nemotron 3 Super | HTTP 200 | Keep |
| Nemotron 3 Ultra | HTTP 503 | Keep |
| Nemotron 3.5 Lightning | 30 s timeout | Keep |
| GPT-OSS 20B | HTTP 200 | Keep |
| Laguna XS 2.1 | 30 s timeout | Keep |
| GLM-5.3 | 30 s timeout; future notice October 27, unsupported after October 28 | Keep until effective retirement |
| GLM-5.3 Flash | 30 s timeout; no past retirement established | Keep |

NVIDIA notice sources: [Mistral Nemotron](https://build.nvidia.com/mistralai/mistral-nemotron),
[Kimi K3](https://build.nvidia.com/moonshotai/kimi-k3), and
[GLM-5.3](https://build.nvidia.com/z-ai/glm-5-3). The generator's explicit
retired-ID list prevents both removed entries from returning during a refresh.
It does not blacklist GLM-5.3's future date or any inconclusive model.

### New chat models

- [Step 5 Preview](https://build.nvidia.com/stepfun-ai/step-5-preview): NVIDIA
  hosted configuration is 1,048,576 context tokens; text/image input. Its
  request maximum spans that combined window, so the extension uses the
  hosted 4096-token default as a conservative output budget. The hosted
  checkpoint always reasons; `high` is the sole visible on level, no effort
  parameter or disable switch. Streaming returned HTTP 200 with separate
  reasoning and final-answer deltas (8.5 s). Preserve assistant reasoning
  during replay per the hosted schema. Tool/vision support is documented,
  not live-tested by this probe.
- [Nemotron 3.5 Super VL](https://build.nvidia.com/nvidia/nemotron-3.5-super-vl-120b-a12b):
  the hosted build configuration is 262,144 context tokens, although the
  upstream architecture card describes 1M. Hosted output maximum is 131,072.
  Text/image input and exact off/low/high controls; playground snippets
  translate these to `enable_thinking` and `low_effort`. All three streamed
  HTTP 200; off yielded 0 reasoning characters, low 175 and high 276 on one
  short prompt. Those samples verify transport/on-off behavior, not a general
  depth ordering. Do not inherit generic Nemotron's 32768 reasoning budget.
  Video and complete tool round trips are outside this extension's new
  verification; Pi's catalog declares text/image input only.

Local reports: `tools/output/refresh-2026-10-17/chat-retirement-audit.json`,
`public-card-audit.json`, and `new-chat-probes.json`. They contain scoped
status/count/settings evidence, not API keys or generated reasoning text.
## Comparison with Pi's built-in `nvidia` provider

Pi 0.85.1 exposed 20 models in the comparison and 21 at runtime, including `z-ai/glm-5.3-flash`. The extension exposed 16. The report counted 11 shared, 9 built-in-only, and 5 extension-only IDs. Nine shared entries differed in a parameter or compatibility field. Both Llama 3.2 Vision models matched exactly. [Run the comparison for installed Pi](chat-model-notes.md#comparison-with-pis-built-in-nvidia-provider)

| Aspect | Built-in `nvidia` | This extension `nvidia-nim` |
|--------|-------------------|-----------------------------|
| Models | 20 curated | 16 curated |
| Shared catalog | 11 models | 11 models |
| Thinking control | Basic metadata; DeepSeek has a native `deepseek` map, but no NIM-specific Kimi, GLM, or Nemotron transforms | Family-specific thinking maps and request transforms |
| Compatibility baseline | `supportsStrictMode: false`, `supportsLongCacheRetention: false`, `supportsStore: false` | Same baseline on every model, plus NIM-specific flags |
| Request normalization | No | Content arrays, `max_tokens`, reasoning replay, and model-specific extras |
| API key | `NVIDIA_API_KEY` | `NVIDIA_NIM_API_KEY` with `NVIDIA_API_KEY` fallback |

The comparison includes headers, reasoning/input declarations, cost, context window, output limit, reasoning budget, thinking-level maps, example request extras, and every compatibility key. Provider-level fields such as `api`, `provider`, and `baseUrl` are intentionally reported separately rather than treated as per-model differences.

Pi's catalog supplied its own limits and prices for Kimi K3, Nemotron 3 Super/Ultra, and GPT-OSS 20B. The extension followed card-derived or probe-verified values for the hosted NIM request and added `reasoningBudget`, `thinkingFormat`, `requiresReasoningContentOnAssistantMessages`, `supportsUsageInStreaming`, and `exampleRequestExtra`.

Built-in-only entries included Gemma 3 4B/12B, Mistral 7B Instruct v0.3, Kimi K2.6, Cosmos Reason2 8B, and two legacy Llama 3.1 Nemotron models. Each returned an account-specific 404 for the audit credential. Extension-only entries included DeepSeek V4.1 Flash, DiffusionGemma 26B, Gemma 4 31B, and Mistral Nemotron. The bundled snapshot counted `z-ai/glm-5.3` and `z-ai/glm-5.3-flash` as shared. Select `nvidia-nim/...` for NIM transforms and compatibility flags or `nvidia/...` for Pi's built-in handling.

### Models with thinking support

The following observations describe the historical catalog. The [November audit](#hosted-retirement-audit-2026-11-30) confirms later retirements.

DeepSeek V4.1 Flash, GLM-5.3 and GLM-5.3 Flash, Kimi K3, Muse Glimmer, DiffusionGemma, Nemotron (3-Nano Omni, 3-Super, 3-Ultra, 3.5 Lightning), GPT-OSS 20B, and Laguna XS 2.1.

- GLM-5.3 and GLM-5.3 Flash always reasoned. Both cards described a generation prompt that opens a think block. `enable_thinking: false` and `thinking: {"type":"disabled"}` still returned `reasoning_content`. The endpoint used `low`, `high`, and `max`, with `max` as the default and fallback. Pi mapped `off`, `minimal`, `medium`, and `xhigh` to `null` and hid them. The template defaulted `clear_thinking` to `false`, so the extension sent `chat_template_kwargs.clear_thinking: true`.
- DeepSeek V4: live NIM requests confirmed content-only non-think and separate `reasoning_content` for high and max via `chat_template_kwargs`. Pi exposes only `off`, `high`, and `max` for these models; `reasoning_effort` travels inside `chat_template_kwargs`.
- The extension then shipped `deepseek-ai/deepseek-v4.1-flash`. The unsuffixed `deepseek-v4-flash` and `deepseek-v4-pro` reached end of life on 2026-08-07. `deepseek-ai/deepseek-v4-pro-0813` followed on 2026-09-14 and `deepseek-ai/deepseek-v4-flash-0731`, shipped by 1.8.1, followed on 2026-09-21. The last ID returned `410 Gone` with its date and disappeared from `/v1/models`. All four Build cards still returned 200 during the audit.
- NVIDIA listed DeepSeek V4.1 Flash (`deepseek-ai/deepseek-v4.1-flash`) on 2026-09-18. The text/image MoE model had a 1,048,576-token combined window and OpenAI-format tool calls. The extension used the card's 262,144-token `max_tokens` default. The schema's maximum spans the full context.

  The schema listed no thinking parameter or Jinja template. In hosted probes on 2026-09-25, `chat_template_kwargs.thinking: false` yielded zero reasoning characters versus 74 by default. Setting `reasoning_effort: "max"` inside the template produced 122 characters, and `"high"` matched the default. Pi exposed `off`, `high`, and `max`. Top-level `"none"` and numeric `100` (from DeepSeek's documented 1–100 scale) each returned HTTP 504 with an empty body.

  The catalog answered in about 200 ms, while a completion took about 198 s to its first byte. Other calls returned empty 504s after roughly 300 s, including with a 1,024-token cap. This pattern suggested queueing. The probes did not establish the cause.
- GLM-5.3 Flash shipped on probe evidence. Its mid-September 2026 card (`build.nvidia.com/z-ai/glm-5-3-flash`) confirmed up to eight images per request, structured output, OpenAI-format tools, a 1,048,576-token context, and `low`, `high`, and `max`. The September 16 probes covered effort, tools, streaming, and vision. About one in three rollout requests returned `404 Function ...: Not found for account`, which did not recur on September 17. Both GLM endpoints took 57 to 123 seconds to first byte and sometimes stalled beyond 150 seconds. Pi required a fresh request after a 404.
- Hosted retirements covered Step-3.7 Flash (2026-08-28), Nemotron 3 Nano 30B (2026-09-01), GPT-OSS 120B (2026-09-03), MiniMax M3 (2026-09-09), DeepSeek V4 Pro 0813 (2026-09-14), and DeepSeek V4 Flash 0731 (2026-09-21). Each returned `410 Gone` with an explicit end-of-life date while its Build card still returned 200.
- Kimi K3 (`moonshotai/kimi-k3`) was then the newest Moonshot model on NIM. The card listed text/image input, a 1,048,576-token context, a 65,536-token output allowance, OpenAI-format tool calls, separate `reasoning_content`, a boolean `chat_template_kwargs.thinking` toggle, and documented `reasoning_effort` levels of `low`, `high`, and `max`. It appeared on Build on 2026-08-28, after the extension had verified the route directly. Identical probes took 1–46 s and sometimes received bursts of 429s.
- Muse Glimmer 30B supports text and image input with a 131,072-token context. Hosted NIM accepts top-level `reasoning_effort` and streams separate `reasoning_content`; `none` was accepted but still produced reasoning in live probes.
- Nemotron 3.5 Lightning 30B has a 1,048,576-token context with text input. NVIDIA documents no `reasoning_effort`; thinking is toggled via `enable_thinking` with a top-level `reasoning_budget` (default 16384, max 32768). Live probes confirmed `enable_thinking: false` and `reasoning_effort: none` both stop reasoning, and tool calls work.
