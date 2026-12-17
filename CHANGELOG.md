# Changelog

All notable changes to `pi-extension-nvidia-nim` are documented here.

## [Unreleased]

## [1.25.0] - 2026-12-17

### Added

- Qwen4 35B A3B for chat, image input, and tool calling with `off`, `low`, `high`, and `xhigh` thinking levels.
- Nemotron 3.5 Decision 8B for text classification through Pi's System One adapter.

### Removed

- Mistral Large 4. NVIDIA retired the hosted endpoint on December 15.

## [1.24.0] - 2026-12-10

### Added

- Register Inkling 2 Mini for chat, with six verified thinking levels, image input, and tool calling.
- Register Perplexity Decider v1.3 as a text-only decision model for Pi codemode and extension callers. It supports yes/no questions, choices, and scores through Pi's System One adapter.

## [1.23.0] - 2026-12-03

### Added

- Register Thinking Machines' Inkling 2 Small after confirming hosted chat, streaming, image understanding, and a tool-call round trip. Pi passes through six accepted thinking levels from `minimal` to `max`. The [hosted probe notes](docs/chat-model-notes.md#inkling-2-small-2026-12-03) record the limits and request behavior.
- Add a filterable capability table to `compare:pi` with exact Pi thinking levels, image operations, and recorded tool-calling evidence for both NVIDIA catalogs.

## [1.22.1] - 2026-11-30

### Fixed

- Remove eight chat models after NVIDIA NIM returned explicit HTTP 410 end-of-life notices for each. The catalog retains 11 chat models and two image models. The [hosted audit](docs/chat-model-notes.md#hosted-retirement-audit-2026-11-30) records each decision.
- Record the date from ISO 8601 retirement notices in the audit report and treat future-dated notices as inconclusive until their effective time.

## [1.22.0] - 2026-11-30

### Added

- Show clickable saved image paths in Pi's terminal UI for direct and codemode calls to `nim-generate-image`. Non-interactive output and structured results retain plain paths.

## [1.21.0] - 2026-11-19

This npm release includes the changes recorded in 1.19.0 through 1.20.1,
which were deployed locally after the previous npm release, 1.18.1.

### Added

- Register Kimi K3.1 Pro (`moonshotai/kimi-k3.1-pro`) with text and image input, a 1,048,576-token context, and NVIDIA's documented 65,536-token output ceiling. Pi sends `low`, `medium`, `high`, and `max` as top-level `reasoning_effort` and preserves assistant reasoning on replay.
- Include Mistral Large 4 with text and image input and its three hosted thinking levels.

### Changed

- Expose Step 5 Preview's low, medium, and high thinking levels. Remove the retired GLM-5.3 and retain GLM-5.3 Flash.

### Fixed

- Preserve native `xhigh` in the fallback thinking ladder.

## [1.20.1] - 2026-11-05

### Fixed

- Recognize native xhigh in the registry's fallback reasoning ladder instead of discarding it and aliasing it to max/high. Preserve existing sparse-ladder fallback behavior and explicit model maps.
- Add regression cases for xhigh with max, without max, and as the only supported effort. The regression failed before the fix; current registered model configurations remain unchanged.

## [1.20.0] - 2026-11-03

### Changed

- Expose Step 5 Preview's documented low/medium/high efforts through native Pi reasoning_effort; preserve reasoning replay and its 131,072-token output allowance. No off/minimal/xhigh/max mode is advertised.
- Remove GLM-5.3 only after explicit hosted HTTP 410 retirement evidence; prevent metadata refresh from restoring it. Retain all timeout and account-gated models, including GLM-5.3 Flash. The current list has 18 chat models and two image models.
- Record fresh catalog, thinking-admission and toggle checks. MiniMax retains five documented efforts and its existing 1M context trial; none/false did not disable its reasoning. Step false exposed inline think tags. Admission does not establish effort-depth ordering.
- Update regression coverage for Step's exact ladder, retired-row exclusion, model counts and Pi 1.5's integer coercion.

- All 14 suites passed on installed Pi 1.5.0; current live observations and their verification limits are consolidated in docs/chat-model-notes.md.

## [1.19.0] - 2026-10-30

### Added

- Mistral Large 4 (`mistralai/mistral-large-4-1t-a52b`): text/image input, the hosted 262,144-token context, and a 131,072-token operating output allowance. Expose exactly `low`, `medium`, and `high` effort levels; `none` and `max` returned HTTP 400, so no off mode is advertised. Preserve assistant `reasoning_content` on replay.
- A dedicated `mistral-large-4` family ahead of the legacy `mistralai/*` rule: top-level `reasoning_effort`, `requiresToolResultName`, and no `requiresThinkingAsText`. Metadata carries the exact three-level ladder and `reasoning-effort` format; no custom request transform is needed.
- The metadata generator preserves the hosted context and operating allowance on refresh, and emits the probe-verified effort ladder instead of the hosted schema's incomplete `none`/`high` enum.

### Verification boundary

- Hosted probes on 2026-10-30: baseline reasoning on by default; `low`, `medium`, and `high` returned HTTP 200 with separate `reasoning_content`; `none` and `max` returned HTTP 400. A streaming request returned reasoning deltas and a normal stop. An in-memory PNG data URL was accepted with HTTP 200. `max_tokens: 262144` and `131,072` were admitted, and an assistant `reasoning_content` replay was accepted; allowance admission does not prove full-length generation, and the extension ships 131,072.
- The API reference and vendor card describe a 1M combined context, but the hosted card reports 262K and no request above it was tested. The extension registers the hosted configuration. A forced `record_number` call returned OpenAI-format `tool_calls`, and its tool-result continuation returned HTTP 200; structured outputs remain documented, not exercised. Sampling remains unset unless the caller supplies it.
- All 14 suites passed with installed Pi 1.4.0. Deployed 1.19.0 with 18 matching SHA-256 hashes; the live listing exposes the new ID with a 262,144-token context and 131,072-token output allowance, reasoning and vision enabled.

## [1.18.1] - 2026-10-25

### Changed

- Set MiniMax M3.1 Flash's registered context window to exactly 1,000,000 tokens for user-requested real-work testing, following its model card. Preserve the choice during metadata regeneration. NVIDIA's hosted listing advertises 262,144; larger hosted requests have not been verified.
- Retain its 65,536-token output allowance, existing reasoning controls and unset sampling defaults.
- All 14 suites passed with installed Pi; the package dry-run contains 29 files. Long-context hosted testing is deferred to real work.

## [1.18.0] - 2026-10-25

### Added

- MiniMax M3.1 Flash (`minimaxai/minimax-m3.1-flash`): text/image input, the hosted 262,144-token context and 65,536-token output allowance. Expose the five documented effort values verbatim (`low`, `medium`, `high`, `xhigh`, `max`), preserving assistant reasoning on replay. No off/minimal mode or unsupported video input is advertised.
- Nemotron 3.5 Bolt E4B (`nvidia/nemotron-3.5-bolt-e4b`): text input, 65,536-token shared context and a 32,768-token operating output allowance. Use Pi's native chat-template on/off toggle; a specific family rule prevents inheritance of generic Nemotron reasoning budgets. The public ID and the documentation's staging-prefixed ID both answered, so normal dispatch uses the public ID without a rewrite or fallback.
- Hosted capability records and regression coverage for exact effort serialization, native thinking toggles, replay, modalities, output defaults, caller overrides, context clamping and sampling omission. The catalog now contains 18 chat models plus both Klein image models.

### Verification boundary

- Both models streamed reasoning and final-answer content through installed Pi 1.4.0 and completed a forced synthetic tool call plus tool-result continuation. MiniMax identified the color of an in-memory synthetic PNG. No user images, files or external tools were used.
- All five MiniMax effort values were admitted; trace samples do not establish a general depth ordering. Bolt off produced no reasoning while on produced separate reasoning content. One exploratory template request was rate-limited; no retry loop or template-effort feature was added.
- Hosted allowance admission does not prove full-length generation. Sampling stays unset; existing models, their output allowances, image handlers and generated metadata rows remain unchanged.
- All 14 suites passed with installed Pi 1.4.0. npm 12.2.1 package dry-run contains 29 files and excludes probe outputs/backups. Deployed 1.18.0 with 18 matching SHA-256 hashes; the live listing exposes both new IDs and all 18 chat models, and deployed request fixtures verify the new output/thinking settings with sampling omitted.

## [1.17.1] - 2026-10-21

### Fixed

- Increase Step 5 Preview's normal output allowance from 4,096 to 131,072 tokens. Its API default was an overly small operating budget for always-on reasoning; the published parameter maximum spans the combined context rather than a separate completion window.
- Increase Llama 3.2 11B Vision's allowance from 4,096 to 8,192 tokens. NVIDIA's model-specific reference documents 8,192, and the shared chat-completions route accepted it. Update generator fallbacks and the Step override, then regenerate only these two metadata rows.
- Keep chat sampling parameters unset by default and preserve explicit caller output/sampling choices. Installed-Pi regression coverage verifies both default allowances, caller caps, remaining-context clamping and sampling omission/pass-through.

### Verification and research

- Two bounded hosted requests using synthetic `Reply only OK.` prompts returned HTTP 200 with the new allowances and `finish_reason=stop`. This establishes allowance admission, not generation of a full 128K/8K response.
- Document the installed Pi 1.3.0 built-in NVIDIA catalog and shared output-sizing behavior, including conflicting catalog versus hosted limits. Step 5 is absent from that bundled catalog. Leave unrelated model limits and thinking handlers unchanged.
- All 14 suites passed. Package dry-run includes 30 files and excludes research outputs/backups; 18 deployed files match development by SHA-256. The live model listing and installed-Pi request fixtures confirm the raised allowances with sampling omitted.

## [1.17.0] - 2026-10-17

### Added

- Optional FLUX 3 `layout` rows (`id`, `[top,left,bottom,right]` bbox, `desc`) in the deferred image tool and native adapter metadata. Validate matching caption tags, unique IDs, integer 0–1000 boxes, positive box area and the full serialized prompt budget; compile into the prompt exactly once, without adding provider body fields or rewriting/truncating user text. The 20-row schema limit is local policy. Result metadata reports the requested element count.
- Dry-run-first probe CLI `--layout-file=LOCAL_JSON`, with bounded file reads and report-only counts rather than prompt/row/path contents.
- FLUX 3 fixed-seed probes swapped red/blue elements in four outputs across two box geometries. Pixel centroids and visual review support approximate placement; shapes can distort or clip. FLUX.2 did not follow the reversed layout reliably, so its structured layout capability stays disabled.

### Fixed

- Both hosted Klein models enforce a **1,062,400-pixel combined area ceiling**, in addition to the 512–1568/16 per-axis grids. Each returned explicit 422 at 1568×1568 and successfully generated fully decoded 800×1328 boundary images. Reject oversized combinations locally, preserving all existing ratio mappings; no silent resizing. Keep unrelated probe candidates from inheriting this newly verified Klein limit.
- Native and tool requests share layout compilation, validation and error handling. Invalid layouts, unsupported-model layouts, oversized compiled prompts and oversized dimensions fail before dispatch.
- The metadata generator's `--prune-retired` mode runs without NVIDIA credentials. The credential check moved off module load and onto the hosted-API path, so the local metadata rewrite no longer exits early in an offline maintenance environment. Every network mode still fails with the same message and exit code when the key is absent.

### Hosted exploration boundary

- FLUX 3 rejected PNG data-URL arrays and strings with HTTP 422, requiring preset `example_id` instead of actual image data. FLUX.2 rejected both forms too. Arbitrary-image editing and multi-reference input remain disabled; preset editing is not reintroduced. No native 4K, exact-pixel preservation or server-side upsampler feature is advertised.
- Regression coverage adds layout/schema/metadata parity, no-dispatch validation, probe privacy and installed-Pi tool/native integration. Existing chat, saving, authentication, cancellation and image normalization paths are preserved.
- All 12 default suites, both installed-Pi integration suites and package checks passed. Deployed 1.17.0 with 18 matching file hashes; a live tool request through installed Pi produced a decoded 1024×1024 JPEG in 5.64 s with the requested red-right/blue-left placement. Both Klein models and all 16 chat models remain registered.

## [1.16.0] - 2026-10-17

### Added

- Register FLUX.2 Klein 4B alongside FLUX 3 Image Klein. FLUX 3 remains the default; an explicit model selection resolves that model's endpoint, defaults and bounds. Both native Pi image generation and the deferred image tool share the existing adapter, without automatic model fallback.
- Enumerate both model IDs in the tool schema and describe their different prompt, step and guidance limits. Add coexistence/validation/no-fallback tests and installed-Pi dispatch checks for both models.

### Fixed

- Refresh FLUX.2's hosted prompt limit to **800 characters**, confirmed by current HTTP 422 validation, despite its stale 10,000-character published schema. Reconfirm both 512–1568/16 dimension axes, steps maximum 4, guidance minimum 1 and uint32 seed. Fresh generation succeeded as a fully decoded 1024×1024 JPEG with steps 4, guidance 1 and seed 42.
- Keep the existing FLUX 3 capability independent (2000-character prompt, steps 50 and guidance 3.5 defaults); settings rejected by one model never silently route to the other.

### Evidence

- Fresh FLUX.1 Dev generation returned HTTP 500 after 81.29 s; Schnell reached a 90 s timeout. Both remain unverified candidates, with inconclusive availability rather than a retirement claim.
- Stable Diffusion XL and Stable Diffusion 3 Medium pages explicitly mark their hosted endpoints deprecated (2025-07-24 and 2026-04-15). Their endpoints returned 404. Qwen Image/Edit embedded examples still target FLUX.1 Dev; this does not establish independent hosted Qwen support. Kontext documents preset-only references, not arbitrary-image uploads.
- Eleven default suites and installed-Pi chat/image integration checks passed. After deployment, installed Pi registered both image models and 16 chat models; an explicit FLUX.2 tool call through the live extension produced a decoded 1024×1024 JPEG in 1.73 s using its own defaults. All 17 deployed runtime/package/documentation files matched development by SHA-256.

## [1.15.0] - 2026-10-17

### Added

- Step 5 Preview (`stepfun-ai/step-5-preview`): text/image input, 1,048,576-token context, always-on reasoning with one visible on level. Preserve assistant reasoning on replay; do not advertise unsupported effort or disable controls. The conservative output budget is the hosted 4096-token default because its published parameter maximum spans the combined window.
- Nemotron 3.5 Super VL (`nvidia/nemotron-3.5-super-vl-120b-a12b`): text/image input, hosted 262,144-token context and 131,072-token completion cap, exact off/low/high modes translated to `enable_thinking` / `low_effort`. No inherited generic reasoning budget or unsupported video input declaration. Both new models streamed separate reasoning/final-answer fields in hosted probes; Super VL off emitted no reasoning.
- Retirement audit command with explicit-retirement, responding and inconclusive classifications. HTTP 404/429/5xx, account gates and timeouts never qualify removal; reports omit raw bodies and credentials. Metadata generator can prune its explicit retired-ID list without refreshing unrelated models.

### Changed

- Replace the registered/default FLUX.2 Klein 4B image model with FLUX 3 Image Klein (`black-forest-labs/flux-3-image-klein`). Its verified hosted endpoint uses a hyphen; the API reference's dotted endpoint returned 404. Successful HTTP 200 output fully pixel-decoded as a 1024×1024 JPEG (steps 50, guidance 3.5, seed 42).
- FLUX 3 has its own capability record: prompt limit 2000 characters, steps 1–50/default 50, hosted-schema guidance >1 through 20/default 3.5, one sample and uint32 seed. A live 422 independently confirmed both dimension axes at 512–1568/16. Ratio mappings remain conveniences; other sizes and sampling boundaries are not generation-qualified. Arbitrary-image editing stays disabled; no `mode` or `model` body fields are sent.
- Metadata extraction recognizes inline image content schemas, alternate reasoning-message names and both chat-completions reference path forms. Keep hosted context distinct from upstream model architecture.

### Removed

- Mistral Nemotron and Kimi K3 from generated metadata and the runtime catalog: both returned explicit HTTP 410 retirement responses and have past NVIDIA deprecation notices. Keep historical capabilities/routing evidence separate from registration. Preserve GLM-5.3 because its October 27/28 notice is future-dated; retain all ten models whose audit response was inconclusive.

### Validation

- Ten offline routing/request/image/model-release suites passed. Installed-Pi image integration and native chat serialization/stream/reasoning-replay fixtures passed. The live extension listed all 16 chat models and registered only FLUX 3 for images; a native authenticated generation through installed Pi 1.3.0 produced another fully decoded 1024×1024 JPEG in 6.04 s. Hosted checks establish these observations, not complete tool round trips, live vision acceptance or generation at every valid dimension.

## [1.14.3] - 2026-10-08

### Changed

- Move the `nim-generate-image` tool to `deferred` exposure: it stays callable from codemode scripts (`tools.nim_generate_image(...)`) but is no longer listed in the codemode tool description, freeing roughly 820 of the 3000 estimated-token inline budget. Scripts discover it through `searchTools()`, `describeTool()`, or `ALL_TOOLS`; `tool_search` or explicit activation (`--tools nim-generate-image`, `defaultTools`) can still declare it. No capability, validation, or saving behavior changed.
- Update tool-exposure regressions to assert the deferred contract; README documents the new discovery paths.

## [1.14.2] - 2026-10-02

### Removed

- Remove public preset editing from the image tool, native metadata, capability records, request translation, and probe CLI. Predefined NVIDIA examples do not meet the goal of editing users\' own images. Keep historical diagnostic evidence without advertising it as a feature.
- Reject legacy preset selectors before dispatch, including direct tool calls that bypass Pi schema validation. No silent generation fallback or quota consumption.
- Replace preset-success regressions with removal/no-dispatch tests; retain the generation grid, ratio aliases, authentication, artifact validation, and exclusive saves unchanged. Arbitrary uploads remain disabled.

## [1.14.1] - 2026-10-02

### Fixed

- Declare Pi 1.0.0+ peer dependencies and installation requirements; label the Pi 0.85.1 provider comparison as historical rather than a supported baseline.
- Reject explicit null image settings in native metadata, including numeric values and aspect ratios, before dispatch. Only undefined settings receive defaults.
- Number saved successes contiguously even when dropped provider artifacts create gaps, while preserving original indices and seeds in result metadata.
- Clarify zero catalog costs as unreported-pricing placeholders, not free inference; distinguish adapter diagnostic text from Klein\'s image-only generative modality.
- Add offline null/no-dispatch, baseline/documentation, dropped-sibling saving, and installed-Pi native metadata regressions. No live inference is required.

## [1.14.0] - 2026-10-02

### Added

- Grid-based Klein generation: width and height independently accept 512–1568 inclusive in increments of 16, with 1024 defaults. Replace the six-pair whitelist using both live hosted validator enums; do not round, crop, or resize requests. Existing aspect-ratio mappings and conflict checks are unchanged.
- One approved height-validation request returned 422 and the full 67-value enum, matching the previously captured width enum. Axis admission does not guarantee every combination or exclude additional server constraints; errors remain structured, without retries.
- Offline validation of all 4,489 grid combinations, boundary/alignment/type rejection, exact payload dimensions, and native installed-Pi dispatch regressions. Preserve unrelated model pair restrictions and preset-0's 1024×1024-only gate.

## [1.13.0] - 2026-10-02

### Added

- Verified non-preset generation resolutions: 1024×768 and 1008×752, plus the exact `4:3` alias for 1024×768. Six tested generation pairs are enabled. Record the hosted width validator's 512–1568 / 16-pixel grid without claiming every combination or promoting container-only height bounds.
- Explicit `preset_example: 0` editing of NVIDIA's predefined green frog, verified at 1024×1024. Shared adapter sends an example-ID array with no `mode`, `model`, or selector body field. Tool/native metadata dispatch retain full Pi auth, cancellation, artifact validation, and non-overwriting saves.
- Separate per-preset evidence and dimension gates. Unknown/unverified IDs, non-square preset edits, and conflicts with file/image-block input fail locally. Arbitrary `inputImage` uploads stay disabled; preset editing does not advertise generic image input or reuse arbitrary-upload evidence.
- Dry-run-first preset probe option, offline regressions, and installed-Pi integration checks for preset dispatch, header-only authentication, endpoint overrides, 4:3 resolution, and quota-free validation failures.

### Evidence

- Approved probes returned the hosted width enum and successfully changed the source frog from green to red with its pose/scene visually preserved. Full decoding and comparison against NVIDIA's public source/output were performed. Scalar fallback was not needed or run. No further inference was performed during implementation; existing texture files were left unchanged.

## [1.12.0] - 2026-10-02

### Added

- Aspect-ratio awareness: `aspect_ratio` maps locally to verified Klein resolutions — 1:1 (1024×1024), landscape 16:9 (1344×768), portrait 9:16 (768×1344), and 21:9 (1568×672). Reject contradictory explicit dimensions and unsupported combinations; never send ratio fields to NVIDIA. Preserve square defaults and report resolved dimensions.
- Evidence-gated reference-image plumbing for future editing models: native Pi image blocks, data-URL array/string transports, bounded local-file reads, strict MIME/base64/container checks, and a local 10 MiB safety ceiling. `inputImage` is available only when model records establish successful editing; current Klein remains text-only and rejects this option before reading/uploading.
- Probe-only model-card/playground resolution sets and explicit reference-image transport probes. No automatic registration or inference retries; source files and private image data stay out of evidence reports. Successful decoding does not automatically establish semantic editing.
- Aspect/edit regressions and installed-Pi checks, including orientation, conflict detection, input validation, source preservation, editing-evidence gates, and candidate isolation. Enforce the hosted 10,000-character prompt limit.

### Verification and limitations

- Five approved hosted requests: 1344×768, 768×1344, and 1568×672 generations succeeded and fully decoded at requested dimensions. Both reference-upload encodings returned HTTP 422; the PNG rejection contained a preset `example_id` hint. Arbitrary-image editing is therefore not enabled or claimed functional.
- Correct stale 1024-only guidance and reversed playground ratio labels. Other upstream model-card resolutions remain probe-only, and raster output descriptions do not establish an API output-format selector.

## [1.11.0] - 2026-10-02

### Fixed

- Normalize artifacts independently: malformed/null siblings no longer discard valid images. Require `SUCCESS`, canonical base64, allowed MIME types, and structurally complete JPEG/PNG/static WebP containers; do not claim these checks fully decode pixels.
- Enforce the hosted uint32 seed bound. Guidance's unknown upper bound is no longer represented by an invented limit.
- Merge headers case-insensitively, including null suppression of authorization defaults and differently cased overrides.
- Timeout/cancellation races now settle stalled payload/response hooks, custom fetch, and body reading, while handling late rejections safely. Validate timeout values before scheduling timers.
- Advanced image tools dispatch through Pi's authenticated runtime, preserving complete auth headers, header-only credentials, and auth-provided endpoint overrides. Runtime authentication failures retain structured errors.
- Correct saved filename extensions and place multi-image suffixes before extensions, without weakening exclusive-create overwrite protection or save-failure image retention. Expose dropped-artifact warnings in tool text.
- Correct README retry claims: global chat retries do not automatically retry image operations. Document the hosted Kontext preset-only restriction and distinguish hosted schemas from container schemas.

### Added

- Evidence-aware per-model settings: names, numeric enums/ranges, exclusive bounds, multiples, required/optional fields, dimension pairs, and explicit input transports. Tool schemas no longer enforce Klein constraints globally; model validation remains authoritative. Unimplemented transports fail locally rather than dropping inputs.
- Maintained dry-run-first `probe:images` tooling, with explicit single-request live opt-in, mandatory pixel decoding for qualification, sanitized exclusive-create reports, and no automatic registration. Dev/Schnell are probe-only candidates; the registered catalog remains 16 chat models plus Klein.
- Genuine encoded image fixtures, hardening/probe regressions, and optional installed-Pi runtime/argument-validator tests using dummy credentials and fail-closed network stubs.

### Verification

- No live inference requests for this release. Candidate availability and new-model generation remain unverified.

## [1.10.1] - 2026-10-02

### Fixed

- Cancellation during asynchronous payload hooks now prevents image requests; hook exceptions become image error results, and cancellation is checked again before accepting response output.
- Image requests honor pi’s resolved model `baseUrl` instead of hard-coding the capability endpoint, preserving endpoint/proxy overrides.
- Relative image save directories resolve against the session workspace; reported saved paths are absolute. Directory-creation failures now return `saveError` while preserving generated images, just like write failures.
- Advanced tool structured results explicitly expose `isError`, so codemode’s documented error check handles generation and save failures correctly.
- Diagnostic logs no longer include caller/provider error messages that may echo prompts, image data, or credentials. HTTP failures retain only safe model/status information in logs.
- Added regression tests for all six review findings, including hook failures and cancellation during response handling.

## [1.10.0] - 2026-10-02

### Added

- Native image generation under the existing `nvidia-nim` provider. `black-forest-labs/flux.2-klein-4b` registers as a `type: "image"` model on a dedicated `nvidia-nim-images` API identifier with its own adapter (`lib/nim-images.ts`), so image requests go straight to `POST https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.2-klein-4b` and never through chat/completions or the `before_provider_request` thinking transforms. The provider now registers the mixed chat + image catalog (`PROVIDER_MODEL_CONFIGS`); all 16 chat models and their hooks are unchanged.
- Per-model image capability records (`models/image-models.ts`): verified bounds only — 1024×1024, `steps` 1–4 (default 4), `samples` 1, `seed` ≥ 0 (0/omitted = random), `cfg_scale` ≥ 1 (default 1). Text input becomes the `prompt` field; the model is identified by the endpoint URL; `mode` is never sent (the live schema is `extra_forbidden` and rejects the documented `mode: "Image Generation"` with HTTP 422). Image input/editing, negative prompts, output-format selection, compression controls, and seamless-texture generation are unverified and rejected locally.
- Response normalization to pi base64 image blocks with the format **sniffed from magic bytes** (JPEG/PNG/WebP) instead of assumed. Per-artifact `finishReason`/`seed` are honored: non-`SUCCESS` artifacts (e.g. content-filtered) and artifacts without decodable image data are dropped and reported with NVIDIA's own `finishReason` quoted verbatim; a run without a usable image is an error. Artifacts also report their seeds as text blocks so runs are reproducible.
- Explicit error handling: HTTP 401/403 authentication, 422 with the server's field detail (the Pydantic `detail[]` shape), 429 with `retry-after`, 5xx with the request ID, malformed JSON, missing `artifacts`, cancellation (`stopReason: "aborted"`), and a distinct client-side timeout (default 5 min, `ImagesOptions.timeoutMs` honored). `onPayload`/`onResponse` instrumentation hooks are honored per the image API contract. No automatic retries.
- Advanced `nim-generate-image` tool (codemode exposure) that reuses the same shared client with pi's credential resolution (`ctx.modelRegistry`). It exposes `width`/`height`/`seed`/`steps`/`cfg_scale` plus optional `saveDir`/`fileName` saving: original encoded bytes preserved (no re-encoding), extension follows the detected format, existing files are never overwritten (exclusive create), and every saved path is reported. Without `saveDir` nothing touches disk — native generation never saves silently.
- Mocked test suite (`test/image-generation-tests.ts`) covering image-model registration and catalog visibility, chat models/hooks staying functional, exact endpoint/auth/request translation, `mode` omission, input/capability validation, JPEG/PNG/WebP sniffing, successful/missing/malformed/filtered/partial artifacts, HTTP 401/403/422/429/5xx, abort/timeout behavior, unknown usage handling, and explicit saving with overwrite protection.

### Notes

- NVIDIA returns **no usage or cost information** for image generation and none is fabricated. The zeroed cost metadata means **unreported pricing, not free inference** — images consume NVIDIA trial credits/plan quota. `cfg_scale: 1` is verified; the live endpoint rejects `0` (published schema says "0 to 0") and the upper limit is unverified. Only 1024×1024 is established despite the wider published dimension enum. The initial implementation was not deployed separately; it is included in the 1.10.1 live deployment.

## [1.9.0] - 2026-09-25

### Added

- Added DeepSeek V4.1 Flash (`deepseek-ai/deepseek-v4.1-flash`, build-listed 2026-09-18): text/image input, a 1,048,576-token **combined** input+output window, OpenAI-format tool calls, and a 262,144-token output cap — the card's own `max_tokens` default.
- Routed it through the existing `deepseek-v4` family. The dotted release declares no Jinja chat template of its own and its documented request schema lists no thinking parameter, but NVIDIA's serving stack implements the same protocol: a controlled probe set on 2026-09-25 (temperature 0, seed 42) measured `thinking: false` + `reasoning_effort: "none"` suppressing reasoning entirely (0 reasoning chars vs 74 for the unparameterised baseline), `"high"` matching the default, and `"max"` deepening it to 122 chars — so pi offers the same off/high/max ladder, and `reasoning_effort` travels inside `chat_template_kwargs`. `"low"` also completed (67 chars) but stays hidden: the delta is within single-sample noise.

### Fixed

- The metadata scraper now recognizes `ImageContentPart` schema names as image input. DeepSeek V4.1 Flash uses that spelling where other cards use `ContentPartImage`, which had left the multimodal release marked text-only.

### Changed

- Added a documented `max_tokens` override to the scraper: when a card's `max_tokens.maximum` spans the whole context window (V4.1 Flash publishes 1,048,576), the card's own default is recorded instead. Prompt and completion share that window, so a cap equal to it bounds the parameter rather than describing an output budget — a client asking for it leaves no room for the prompt it must accompany. Pi sizes each request with its own `contextWindow - prompt - safety` clamp, and the 1M value would also advertise `max-out: 1M` in `pi --list-models`.
- Extended the probe matrix with numeric `reasoning_effort` cases (100 and 50). Both answered `504` on V4.1 Flash, as did the string-valued top-level effort, so DeepSeek's documented 1–100 reference-encoding effort is not reachable through the hosted API.

### Removed

- Removed `deepseek-ai/deepseek-v4-flash-0731`, which NVIDIA retired on **2026-09-21**: it answers `410 Gone` with that end-of-life date on every attempt (confirmed three times, ~120–440 ms), has dropped from `/v1/models`, and its build card still answers 200 — exactly the pattern the triage table says to trust the sweep for. It was the extension's last Dash-suffixed V4 endpoint; `deepseek-ai/deepseek-v4.1-flash` now carries the `deepseek-v4` family. The ID was added to `RETIRED_MODEL_IDS`, so a full metadata refresh cannot resurrect it, and the request-snapshot and registry tests now assert it stays out of the catalog while the family itself is still covered through V4.1.
- The extension ships 16 models again; `npm run compare:pi` reports `deepseek-ai/deepseek-v4.1-flash` as extension-only.

### Verification

- `npm test` (refactor checks, request snapshots, Pi-provider comparison)
- `npx tsx tools/probe_nim.ts --model=deepseek-ai/deepseek-v4.1-flash --cases=baseline-stream,reasoning-effort-numeric-100,reasoning-effort-none-only,deepseek-v4-nonthink` and a follow-up run with `deepseek-v4-high,deepseek-v4-max,nested-effort-low`
- Expect heavy queueing on this endpoint: `/v1/models` answers in ~200 ms, while an accepted completion waited ~198 s for its first byte. When the queue saturates, the gateway answers `504` after ~300 s with an empty body — an end-to-end request with the shipped 262,144-token cap hit that once, and a 1,024-token request hit it at the same moment minutes later, so the cap is not the cause (262,144 is the card's own default, i.e. the value the endpoint uses when the client omits `max_tokens`). The cap A/B therefore stays unresolved until the endpoint admits requests consistently again.

## [1.8.1] - 2026-09-17

### Fixed

- GLM-5.3 and GLM-5.3 Flash now expose exactly the three efforts the hosted endpoint accepts — `low`, `high` and `max`. The derived effort map used to alias pi's `minimal`, `medium` and `xhigh` levels onto the nearest supported value, so the picker showed six levels for a model that supports three. Metadata can now carry an explicit `thinkingLevelMap`, and the scraper emits the verbatim ladder for GLM 5.3+; other `reasoning-effort` models are unchanged, so gpt-oss keeps its intentional `minimal` → `low` alias.
- `tools/fetch_nim_metadata.ts` now reads structured-output support from the model card's capability list, so a full metadata refresh records `true` for the GLM-5.3 endpoints instead of falling back to ID heuristics. The field is informational (full-mode metadata only) and does not change the shipped catalog.

## [1.8.0] - 2026-09-16

### Added

- Added NVIDIA GLM-5.3 (`z-ai/glm-5.3`, text input) and GLM-5.3 Flash (`z-ai/glm-5.3-flash`, text/image input). Both carry a 1,048,576-token context and a 131,072-token output budget, and route through metadata alone: `thinkingFormat: reasoning-effort` with `reasoningEffortValues: low, high, max` produces `supportsReasoningEffort` with no `off` level, and `exampleRequestExtra` injects `chat_template_kwargs.clear_thinking: true`.
- Added a reproducible comparison against Pi's built-in `nvidia` provider. `npm run compare:pi` now reports shared, official-only, and extension-only models plus all parameter and compatibility differences.

### Fixed

- Applied Pi's official NVIDIA compatibility baseline (`supportsStrictMode: false` and `supportsLongCacheRetention: false`) to every model family, including specific families that bypass the default catch-all.
- Aligned both Llama 3.2 vision entries with Pi's official hosted catalog: text/image input, 128K context, and 4K/8K output limits.

### Changed

- Documented the HTTP 404 `Function '<uuid>': Not found for account` response in Troubleshooting. It comes from NVIDIA's NVCF routing layer when a model's function is not entitled for the caller's account, it is distinguishable from a retired model (`410 Gone`), and the fix is an NVIDIA-side access request rather than a client change.
- Generalized build-page slug resolution in the metadata scraper: dotted model IDs now resolve through a dashed slug (`z-ai/glm-5.3` → `z-ai/glm-5-3`) using the markdown card as the existence check, so future `x.y` IDs work without a per-model special case.
- Taught the scraper the GLM 5.3+ pattern (version-aware `/^z-ai\/glm-5\.[3-9]/`), including version-aware context/output fallbacks (1,048,576 / 131,072), the `low|high|max` effort ladder, `clear_thinking`, tool calling, and Flash's image input.
- Stopped treating `max_tokens.default` as a maximum. It is the playground prefill (usually 1024); only a published `maximum` is now recorded, so a model with a 128K output budget can no longer be written down as 1024.
- Added a retired/ghost ID guard to the scraper so a full refresh cannot resurrect models that are gone or unentitled, and refused single-model regeneration for those IDs.

### Removed

- Removed five end-of-life models that answer `410 Gone` on every request: `stepfun-ai/step-3.7-flash`, `nvidia/nemotron-3-nano-30b-a3b`, `openai/gpt-oss-120b`, `minimaxai/minimax-m3`, and `deepseek-ai/deepseek-v4-pro-0813`. The extension now ships 16 models, and the compatibility matrix no longer lists MiniMax M3, StepFun, or DeepSeek V4 Pro 0813.
- Removed the orphaned `minimax-m3` and `stepfun` families, the unreachable `minimax-inline` handler branch and thinking format, and the MiniMax M3 / Step-3.7 Flash capability records.

## [1.7.1] - 2026-08-28

### Added

- Kimi K3 thinking-effort ladder: pi now offers off / low / high / max for `moonshotai/kimi-k3`. The `kimi` handler keeps the mapped top-level `reasoning_effort` when thinking is on (defaults `"high"` when absent) and deletes it when off, alongside the probe-verified boolean `chat_template_kwargs.thinking` toggle. NVIDIA's build card documents exactly this transport (`reasoningEffortValues: low, high, max`; the canonical example sends top-level `reasoning_effort` with no kwargs and runs clean on the hosted endpoint). The depth difference between effort levels is not yet measured under the free tier's capacity limits (429 bursts).

### Changed

- Kimi K3 is officially listed on the build page as of 2026-08-28; the catalog entry was refreshed through the scraper instead of estimates: official `contextWindow` 1,048,576 (was the 1M upstream-spec estimate), and the card-provided `reasoningEffortValues` and `exampleRequestExtra` now ride on the entry. The scraper fallback map mirrors the official values. README corrected accordingly (listing status, context size, effort ladder, matrix row).

## [1.7.0] - 2026-08-27

### Added

- Added Kimi K3 (`moonshotai/kimi-k3`), the newest Moonshot model on NIM: text/image input, 1M context, 65,536-token output, OpenAI-format tool calls, and a boolean `chat_template_kwargs.thinking` toggle with separate `reasoning_content`. It is live on the API but unlisted from the build page catalog and undocumented in the API reference; vision, tools, on/off thinking, and streaming are probe-verified (2026-08-27). Context is the upstream Moonshot 1M spec; max output is a lineage estimate from Kimi K2.6. **Practical warning: near unusable at times — probe latency ranged 1-46 s for the same request.**
- New `kimi` handler format and family routing; the level map collapses every non-off pi level onto the single hosted on-mode.

### Removed

- Removed 14 models confirmed HTTP 410 Gone in the 2026-08-27 aliveness sweep: Llama 3.1 70B/8B, Llama 3.2 1B/3B, Llama 3.3 70B, Nemotron Nano 8B v1 + VL 8B, Nemotron Super 49B v1/v1.5, Nemotron Mini 4B, Nemotron Nano 12B v2 VL, Nemotron Nano 9B v2, Inkling, and GLM-5.2. Sessions pinned to any of these must switch to a current model.
- Dropped the families and handler branches that only served removed models: `glm` (`zai` transport), `inkling`, `nemotron-super-detailed` (`nemotron-system-detailed`), and `nemotron-system-think`. The GLM request-contract test file was removed with them.

### Changed

- Kept DeepSeek V4 Flash 0731 despite it returning instant 404 "function not found" on chat requests across five attempts — judged a temporary outage (the build-page card is still present). Pin `deepseek-ai/deepseek-v4-pro-0813` for reliable DeepSeek V4 access meanwhile; the Pro endpoint answered live.
- Documented NIM availability volatility in the README: models retire at short notice, staged endpoints answer intermittently, and per-model latency swings between 1 s and 45 s.

## [1.6.0] - 2026-08-27

### Added

- Added DeepSeek V4 Pro (`deepseek-ai/deepseek-v4-pro-0813`) with text input, a 1,000,000-token context, and 16,384-token output. It routes through the existing `deepseek-v4` family: `chat_template_kwargs` thinking transport with `none`/`high`/`max` efforts (default `max`), matching the probe-verified V4 Flash handling.

## [1.5.1] - 2026-08-15

### Changed

- Documented in the README that the extension ships the current live DeepSeek V4 Flash endpoint, `deepseek-ai/deepseek-v4-flash-0731`, and that NVIDIA retired the unsuffixed `deepseek-v4-flash` and `deepseek-v4-pro` IDs on 2026-08-07.

## [1.5.0] - 2026-08-15

### Changed

- Pointed DeepSeek V4 at `deepseek-ai/deepseek-v4-flash-0731` after NVIDIA retired the unsuffixed `deepseek-v4-flash` and `deepseek-v4-pro` endpoints (end of life 2026-08-07). The same `chat_template_kwargs` thinking transport was re-verified on the new endpoint for none/high/max modes.

### Removed

- Removed the dead `deepseek-ai/deepseek-v4-flash` and `deepseek-ai/deepseek-v4-pro` metadata entries, which now return HTTP 410. Sessions pinned to the old IDs must switch to `deepseek-ai/deepseek-v4-flash-0731`.
- Removed 25 additional retired NIM models confirmed HTTP 410 Gone against the live catalog: Dracarys Llama 3.1, Seed OSS 36B, Gemma 2 2B, Gemma 3N e2b/e4b, Llama 4 Maverick, Phi-4 Mini/Multimodal, MiniMax M2.7, Ministral 14B, Mistral Large 3 675B, Mistral Medium 3.5, Mistral Small 4, Mixtral 8x7B, GLiNER PII, Ising Calibration 1-35b, both retired content-safety models, Qwen3 Next 80B, Qwen3.5 122B/397B, Sarvam M, Step 3.5 Flash, Stockmark 2, Solar 10.7B.
- Dropped families and handler branches that only served retired models: Seed OSS `thinking-budget` transport, MiniMax M2 family, and 15 other zero-match family patterns.
- Removed 32 further models that are still listed in the `/v1/models` catalog but return an instant 404 "Function not found for account" on chat requests (verified across three sweeps spanning hours, with healthy controls in the same runs): Yi Large, Jamba 1.5, DBRX, DeepSeek Coder 6.7B, Gemma 2B/3, Granite 3.0, Codellama 70B, Llama 2 70B, Phi-3 Vision/MoE, Codestral 22B, Mistral 7B/Large/Large 2, Mixtral 8x22B, Kimi K2.6, Mistral Nemo, Llama 3.1 Nemotron 51B/70B/Ultra 253B, Mistral Nemo Minitron, Nemotron 4 340B, Nemotron Nano 3 30B, VILA, all four Palmyra models, Zamba 2.
- Dropped the `deepseek-nim` handler format entirely (Kimi K2.6 and Nemotron Ultra were its last consumers) and 11 zero-match families (kimi-k2.6, kimi, mixtral, phi, writer, granite, jamba, yi, dbrx, zamba, nemotron-ultra).

## [1.4.0] - 2026-08-12

### Added

- Added NVIDIA Nemotron 3.5 Lightning 30B (`nvidia/nemotron-3.5-lightning-30b-a3b`) with text input, a 1,048,576-token context, and 32,768-token output.
- Nemotron 3.5 Lightning routes through the `nemotron-3-super-effort` handler (`enable_thinking` + `reasoning_budget`); NVIDIA documents no `reasoning_effort` for this model.

### Verified

- Hosted NIM accepted `enable_thinking`, `reasoning_budget`, streamed separate `reasoning_content`, and emitted live tool calls. Both `enable_thinking: false` and `reasoning_effort: none` stopped reasoning; all documented reasoning-effort values were accepted.

## [1.3.0] - 2026-08-11

### Added

- Added Meta Muse Glimmer 30B (`meta/muse-glimmer-30b`) with text/image input, a 131,072-token context, top-level reasoning-effort mapping, and separate reasoning-content streaming.
- Added generated single-model metadata updates and a fallback scraper for NVIDIA's ReadMe-powered API reference pages.

### Verified

- Hosted NIM accepted Muse Glimmer streaming, usage, documented reasoning-effort values, and tool payloads. Tool-call emission was not observed, and `reasoning_effort: "none"` still returned reasoning content.

## [1.2.1] - 2026-07-16

### Fixed

- Restricted DeepSeek V4 Flash thinking levels to off, high, and max — the only choices verified on hosted NIM. Intermediate levels (minimal, low, medium, xhigh) are no longer mapped.

## [1.2.0] - 2026-07-16

### Added

- Exposed DeepSeek max reasoning level and expanded probe coverage for additional models.

### Fixed

- Restored hosted NIM reasoning effort mapping for GLM-5.2.

## [1.1.3] - 2026-07-16

### Changed

- Refined README for clarity and consistent formatting.

## [1.1.2] - 2026-07-16

### Changed

- Removed interactive `/nim-doctor` command; diagnostics are now handled through the extension's standard capabilities reports.

## [1.1.1] - 2026-07-16

### Fixed

- Verified GLM-5.2 and MiniMax M3 transport behavior updated capabilities records.

## [1.1.0] - 2026-07-16

### Added

- Added Thinking Machines Inkling (`thinkingmachines/inkling`) with always-on reasoning support.
- Added Poolside Laguna XS 2.1 (`poolside/laguna-xs-2.1`) with native thinking on/off routing.
- Added model capability records and opt-in live probe tooling.
- Added opt-in live probes for request, response, streaming, usage, and tool behavior.

### Changed

- Expanded request regression coverage for Kimi, MiniMax, Nemotron, Inkling, and Laguna families.
- Applied `supportsStore: false` to all NIM model compatibility merges.
- Improved documentation for provider selection, authentication, compatibility evidence, and troubleshooting.
- Kept response streaming on Pi's built-in `openai-completions` path; no custom stream implementation was added.

### Verification

- `npm test`
- `npm pack --dry-run`
- Live streaming and usage probes for GLM-5.2, MiniMax M3, Inkling, and Laguna XS 2.1

Tool-call support remains model-specific and is not claimed unless a live probe
observes a tool-call and tool-result round trip.
