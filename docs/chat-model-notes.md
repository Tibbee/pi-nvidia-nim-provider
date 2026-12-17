# Chat model notes and provider comparison

[Back to the README](../README.md#chat-models-and-thinking-support)

## Check the current catalog

From the project directory, run the report to see the thinking levels Pi exposes, image capabilities, and tool-call evidence for each registered model.

```bash
npm run compare:pi -- --capabilities-only --catalog=extension
```

In the report, `documented` means a source publishes tool support, `probe-verified` means a hosted test recorded it, and `unknown` means the project has neither. Image-only rows show `n/a` for tool calling. See the [README examples](../README.md#compare-with-pis-built-in-provider) for filters and exports.

## Comparison with Pi's built-in `nvidia` provider

Run the full comparison to include both catalogs, exact differences in model fields and request defaults, and separate provider settings such as `api`, `provider`, and `baseUrl`.

```bash
npm run compare:pi -- \
  --json-output=tools/output/pi-nvidia-compare.json \
  --markdown-output=tools/output/pi-nvidia-compare.md
```

The extension adds NIM-specific request fields and reasoning replay. Pi's built-in provider uses its own curated metadata. A catalog limit or an accepted short request leaves full-length generation unverified. [Earlier Pi comparison](chat-probe-history.md#comparison-with-pis-built-in-nvidia-provider)

## Verified compatibility matrix

`Probe-passed` covers the tested request. Some models map several visible Pi labels to one hosted setting. Use the catalog report for exact labels and see the historical notes for probe dates and methods.

| Model | Reasoning control | Request | Response | Streaming | Tools |
|-------|-------------------|---------|----------|-----------|-------|
| Inkling 2 Small | minimal / low / medium / high / xhigh / max | top-level `reasoning_effort` (probe-passed) | separate `reasoning_content`; replay accepted (probe-passed) | probe-passed 2026-12-03 | automatic call and round trip probe-passed 2026-12-03 |
| Inkling 2 Mini | minimal / low / medium / high / xhigh / max | top-level `reasoning_effort` (probe-passed) | separate `reasoning_content`; replay accepted (probe-passed) | probe-passed 2026-12-10 | automatic call and round trip probe-passed 2026-12-10 |
| Kimi K3.1 Pro | low / medium / high / max | top-level `reasoning_effort` | `reasoning_content` replay supported by schema | documented | documented |
| Qwen4 35B A3B | off / low / high / xhigh | top-level `reasoning_effort`, off sends `none` | separate `reasoning_content`, replay accepted | probe-passed 2026-12-17 | automatic call and round trip probe-passed 2026-12-17 |
| MiniMax M3.1 Flash | low / medium / high / xhigh / max; no advertised off mode | top-level `reasoning_effort` (probe-passed) | separate `reasoning_content` (probe-passed) | probe-passed 2026-10-25 | round trip probe-passed |
| Nemotron 3.5 Bolt E4B | off / on (Pi high) | native `enable_thinking` (probe-passed) | separate `reasoning_content`; none when off (probe-passed) | probe-passed 2026-10-25 | round trip probe-passed |
| Step 5 Preview | low / medium / high; always-on | top-level `reasoning_effort` (admission probed) | `reasoning_content` (probe-passed) | probe-passed 2026-10-17 | documented |
| Nemotron 3.5 Super VL | off / low / high | `enable_thinking` / `low_effort` (probe-passed) | separate `reasoning_content`; none when off (probe-passed) | probe-passed 2026-10-17 | documented |
| GLM-5.3 Flash | low / high / max (exactly three levels); always-on; image input (up to 8/request) | `reasoning_effort` (probe-passed) | `reasoning_content` (probe-passed) | probe-passed | probe-passed |
| Laguna XS 2.1 | on / off toggle | `enable_thinking` (probe-passed) | `reasoning_content` (probe-passed) | probe-passed | unknown |
| Nemotron 3.5 Lightning 30B | enable_thinking on/off | `enable_thinking` + `reasoning_budget` (probe-passed) | `reasoning_content` (probe-passed) | probe-passed | probe-passed |

Models outside this table use their family settings. The [compatibility records](../models/capabilities.ts) contain available evidence. For GLM-5.3 Flash, the extension sends `chat_template_kwargs.clear_thinking: true`, and a fresh turn still reasons at every supported effort. [GLM probe history](chat-probe-history.md#models-with-thinking-support)

## Hosted access errors

An account-specific 404 means NVIDIA resolved the Cloud Functions route and the account could not invoke it. Possible causes include missing access, a deprovisioned function, or a rollout still in progress.

```json
{"status":404,"title":"Not Found","detail":"Function 'ee47df99-...': Not found for account '4bwJy-...'"}
```

Check the model page for an access request. If every model returns an account error, ask NVIDIA whether the organization has Public API Endpoints enabled. A new key for the same account has the same entitlements.

Use an authenticated completion to confirm access. On 2026-09-16, `GET /v1/models` listed `moonshotai/kimi-k2.6` and `google/gemma-3-12b-it`, and both returned an account error with the audit credential. Pi can retry `429` and `5xx`. For a transient `404`, issue a fresh request.

## Hosted chat watchlist

Recheck DeepSeek V4.1 Flash 1017 at the next catalog refresh. Register the exact served ID after an authenticated POST to `https://integrate.api.nvidia.com/v1/chat/completions` returns HTTP 200 with a usable completion.

On 2026-11-30, the authenticated catalog listed no DeepSeek IDs. The gateway gave plain HTTP 404 for `deepseek-ai/deepseek-v4.1-flash-1017`, `deepseek-ai/DeepSeek-V4.1-Flash-1017`, and `nvidia/DeepSeek-V4.1-Flash-1017-NVFP4`. The older `deepseek-ai/deepseek-v4.1-flash` returned HTTP 410 with an end-of-life notice. [NVIDIA's downloadable 1017 checkpoint](https://huggingface.co/nvidia/DeepSeek-V4.1-Flash-1017-NVFP4)

## Inkling 2 Small (2026-12-03)

NVIDIA's authenticated catalog listed `thinkingmachines/inkling-2-small`. A short chat request returned HTTP 200 with the expected answer `12`. At default effort it returned the answer and separate reasoning.

| Capability | Hosted result |
|---|---|
| Thinking | All six levels in the matrix completed the same short prompt as top-level `reasoning_effort`. An HTTP 400 for an invalid value listed the recognized enum, including the undocumented `minimal`. |
| Disabling thinking | Pi hides `off`. With `none`, one short request returned separate reasoning and another returned only the answer. A longer request reasoned in the answer field and hit the cap. A short request with `chat_template_kwargs.enable_thinking: false` still returned separate reasoning. |
| Streaming | Requests at `low`, `medium`, `high`, `xhigh`, and `max` returned separate `reasoning_content` and answer deltas, followed by the stream terminator. |
| Vision | The model read a 192×192 PNG data URL and identified a red circle on the left and a blue square on the right. |
| Tool calling | In JSON and streaming, the model chose the supplied function on its own and returned the requested argument and a call ID. After replaying assistant reasoning, it answered with the value from the tool result. |

At temperature zero, `minimal` and `low` solved a counting problem within 4,096 tokens. Default effort and `medium` through `max` hit the cap before answering. These single samples leave relative reasoning depth open. NVIDIA documents a 1M-token combined context and a 131,072-token output limit. A short request at `max_tokens: 131072` succeeded. The probes did not fill either limit.

[NVIDIA model card](https://build.nvidia.com/thinkingmachines/inkling-2-small/modelcard) ·
[NVIDIA API reference](https://build.nvidia.com/thinkingmachines/inkling-2-small/apireference)

## Inkling 2 Mini (2026-12-10)

All six Pi efforts completed a short arithmetic prompt. `none` still returned separate reasoning, so Pi hides `off`. The hosted route streamed reasoning and text, identified both colors in a synthetic PNG, and completed an automatic tool call and tool-result turn with reasoning replay. NVIDIA lists a 1M-token context. A short request at `max_tokens: 131072` succeeded. [NVIDIA model card](https://build.nvidia.com/thinkingmachines/inkling-2-mini/modelcard)

## Qwen4 35B A3B (2026-12-17)

[Qwen4](https://build.nvidia.com/qwen/qwen4-35b-a3b/modelcard) identified a red PNG and completed a tool call with reasoning replay. One earlier attempt repeated the tool call. Both `none` and `off` suppressed reasoning. NVIDIA accepted `ultra` as well, but Pi has no matching level. The endpoint rejected `minimal`, `medium`, and `max`. The 1,048,576-token context includes reasoning. A short request accepted a 131,072-token output allowance.

## Nemotron 3.5 Decision 8B

Use `nvidia/nemotron-3.5-decision-8b` in the example below to classify text with Nemotron. It supports the same three question types as Decider. [NVIDIA lists a 131,072-token input limit](https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/modelcard) including the questions and options.

## Perplexity Decider v1.3

Decider uses NVIDIA's text-only `/v1/systemone` route. Pi's adapter maps `bool` to NVIDIA's `noul` and parses the probabilities and scores. Pass a JSON object as `state`. The extension serializes the final state to text, including changes made by a payload hook. Agents can use it for tasks such as sorting support tickets.

```js
const model = await models.getModelOfType("classifier", "nvidia-nim", "perplexity-ai/pplx-decider-v1.3");
const result = await models.classify(model, {
  state: { ticket: "Checkout charges sales tax twice." },
  questions: {
    category: {
      type: "choice",
      instructions: "Choose the ticket category.",
      criteria: { billing: "Money or charges", interface: "Design or usability" },
    },
  },
});
if (result.stopReason !== "stop") return result.errorMessage;
return result.answers.category;
```

[NVIDIA API reference](https://build.nvidia.com/perplexity-ai/pplx-decider-v1-3/apireference)

## Mistral Large 4 retirement

On 2026-12-17, two hosted chat requests for `mistralai/mistral-large-4-1t-a52b` returned HTTP 410 with an end-of-life date of 2026-12-15 09:00 UTC. Version 1.25.0 removes it.

## Hosted retirement audit 2026-11-30

Version 1.22.1 removed eight endpoints, including DiffusionGemma, after NVIDIA twice returned HTTP 410 with each exact model ID and a past end-of-life date. A timeout, generic 404, or missing catalog entry leaves availability unresolved.

MiniMax M3.1 Flash and Kimi K3.1 Pro answered the low-effort follow-up after 86.7 and 180.0 seconds. GLM-5.3 Flash hit the 300-second deadline and stays registered pending explicit NVIDIA retirement. See the [per-model results](chat-probe-history.md#hosted-retirement-audit-2026-11-30) and [earlier chat probes](chat-probe-history.md).
