# Image generation probe history

These records describe the extension and NVIDIA endpoints at the time of each probe. Dispatch tests used programmatic calls and left manual terminal interaction untested. See the [image generation guide](image-generation.md) for current limits, examples, and probe commands.

## Hosted exploration and usable layout guidance (1.17.0, 2026-10-17)

Eight of 18 one-shot requests generated images. The rest tested validation and uploads with synthetic inputs.

| Question | FLUX 3 Image Klein | FLUX.2 Klein 4B |
|---|---|---|
| PNG data-URL array input | 422: requires preset example_id instead of actual image data | 422 |
| PNG data-URL string input | Same explicit preset rejection | 422 |
| Opposite layout rows at fixed seed 42 | Four decoded images across two box geometries moved red/blue centers to requested opposite sides | Left case matched, reversed case did not; no reliable layout claim |
| Requested 1568×1568 | 422: 2,458,624 exceeds supported image size 1,062,400 | Same explicit ceiling |
| Exact 800×1328 area boundary | 200, SUCCESS JPEG, fully decoded at requested dimensions | 200, SUCCESS JPEG, fully decoded at requested dimensions |
| Requested 4096×4096 | 422: dimensions outside hosted axis grids | Same |

The 800×1328 test hit the exact 1.06 MP limit for both models. Most other sizes on the 512 to 1568 grid remained untested on the hosted endpoints. The four FLUX 3 layouts moved red between normalized x=0.239 and 0.763, with blue on the opposite side. Tall boxes stretched or clipped shapes. FLUX.2 kept red on the left after the swap.

Reports and JPEGs are local under `tools/output/klein-explore-2026-10-17/`. The JSON files record settings, status, decoded dimensions, and color centroids. The reference was a synthetic green square on white. See `flux3-image-array.json`, `flux3-image-string.json`, `flux2-image-array.json`, `flux2-image-string.json`, `*-layout-*.json`, `*-size-error.json`, `*-area-boundary.json`, and `*-4096-validation.json`. Compare `flux3-square-layout-red-left-0.jpg` and `flux3-square-layout-red-right-0.jpg`.

Version 1.17.0 passed 12 default suites, both installed-Pi suites, and packaging checks. All 18 deployed file hashes matched. A nineteenth request through the deployed tool generated a 1024×1024 JPEG in 5.64 seconds, with red at 0.762 and blue at 0.239. It sent layout once, inside `prompt`. Pi listed 16 chat and two image models. The check covered the deployed adapter. See `live-layout.json` and `live-layout.jpg`.

## Two Klein models (1.16.0, 2026-10-17)

Version 1.16.0 registered `black-forest-labs/flux-3-image-klein` as the default and `black-forest-labs/flux.2-klein-4b` as an alternative. Both shared the adapter with their own defaults.

FLUX.2 returned a decoded 1024×1024 JPEG in 1.67 seconds at steps 4, guidance 1, samples 1, and seed 42. Hosted validation confirmed the 512 to 1568 axis range in 16-pixel increments, a 4-step maximum, guidance of at least 1, seed below 4294967296, and an 800-character prompt cap. The published schema listed 10,000 characters. The extension follows the hosted limit. FLUX 3 kept its 2,000-character cap and defaults of 50 steps and 3.5 guidance.

### Other hosted image models checked 2026-10-17

| Model | Probe result on October 17 | Extension status |
|---|---|---|
| FLUX.1 Dev | Generation at 1024×1024, steps 5, guidance 5, seed 42 returned HTTP 500 after 81.29 s | Unverified candidate; inconclusive availability, no retirement established |
| FLUX.1 Schnell | Generation at 1024×1024, steps 4, guidance 0, seed 42 reached the 90 s client timeout | Unverified candidate; inconclusive availability, no retirement established |
| FLUX.1 Kontext Dev | Hosted schema explicitly restricts reference input to predefined example IDs 0–2 | Not an arbitrary-image editing feature; excluded from registration; no new inference probe |
| Stable Diffusion XL | NVIDIA page explicitly marks endpoint deprecated as of 2025-07-24; build and reference endpoint spellings returned 404 | Deprecated hosted endpoint; not registered |
| Stable Diffusion 3 Medium | NVIDIA page explicitly marks endpoint deprecated as of 2026-04-15; endpoint returned 404 | Deprecated hosted endpoint; not registered |
| Qwen Image / Image Edit | Pages describe downloadable models; embedded request examples still identify FLUX.1 Dev | Independent hosted Qwen generation is not established; not registered |

Model pages include [Dev](https://build.nvidia.com/black-forest-labs/flux_1-dev),
[Schnell](https://build.nvidia.com/black-forest-labs/flux_1-schnell),
[Kontext](https://build.nvidia.com/black-forest-labs/flux_1-kontext-dev),
[SDXL](https://build.nvidia.com/stabilityai/stable-diffusion-xl),
[SD3 Medium](https://build.nvidia.com/stabilityai/stable-diffusion-3-medium),
[Qwen Image](https://build.nvidia.com/qwen/qwen-image) and
[Qwen Image Edit](https://build.nvidia.com/qwen/qwen-image-edit).
The Stable Diffusion classifications came from dated notices. The FLUX.1 errors left availability unresolved. Local report: `tools/output/coexist-2026-10-17/hosted-image-checks.json`.

Installed Pi exposed two image models and 16 chat models. The deployed tool generated a decoded 1024×1024 FLUX.2 JPEG in 1.73 seconds at steps 4 and guidance 1. Eleven default suites, installed-Pi image coexistence, auth and validation checks, the chat regression suite, package dry run, and deployment file hashes passed. The checks covered API dispatch and a sample of the dimension grid. See `tools/output/coexist-2026-10-17/live-pi-images.json`.

## FLUX 3 replacement (1.15.0, 2026-10-17)

Version 1.15.0 registered `black-forest-labs/flux-3-image-klein` as the sole image model and kept FLUX.2 in the probe tools until 1.16.0.

The playground URL `POST https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein` returned HTTP 200 in 5.05 seconds. The adapter uses that hyphenated URL and omits `mode` and `model`. The dotted `flux.3-image-klein` path from the API reference returned 404. [FLUX 3 playground](https://build.nvidia.com/black-forest-labs/flux-3-image-klein)

The SUCCESS JPEG fully decoded at 1024×1024 with steps 50, guidance 3.5, samples 1, and seed 42. HTTP 422 confirmed the 512 to 1568 axis grid in 16-pixel increments and the prompt and step caps. Build descriptions listed smaller enums or 1024 only. The probe verified the default square, with 4,489 axis pairs and the combined area cap still unresolved. [Current FLUX 3 parameters](image-generation.md#flux-3-parameters)

The hosted schema exposed predefined examples. The extension rejected user images before reading or uploading them. Saving and request handling shared the existing adapter.

Local evidence (no credentials or raw inference text):
`tools/output/refresh-2026-10-17/flux3-generation-hosted.json` and
`tools/output/refresh-2026-10-17/flux3-validation.json`.

The deployed extension registered through Pi 1.3.0's `ModelRuntime`/`ModelRegistry` with disposable state. Authenticated native dispatch returned a decoded 1024×1024 JPEG in 6.04 seconds at default settings and seed 42. Pi exposed 16 chat models and only FLUX 3 for images. See `tools/output/refresh-2026-10-17/live-pi-images.json`.

## Preset removal (1.14.2)

Version 1.14.2 removed the preset selector, example-ID translation, and probe CLI option. The tool and native adapter reject legacy `preset_example` values before dispatch. The removal kept the dimension grid and ratio aliases. [Earlier preset test](#historical-non-preset-resolutions-and-preset-editing-1130)

## Runtime requirements and strict settings (1.14.1)

Version 1.14.1 required Pi 1.0.0 or later (`pi-ai` and `pi-coding-agent`) for mixed-operation registration and authenticated image dispatch. It introduced strict local validation and contiguous numbering for saved successes. Klein remained image-only. Seed notes and warnings came from the adapter. See [request and output handling](image-generation.md#request-and-output-handling) for current behavior.

## Resolution policy introduced in 1.14.0

A height probe with `width=1024, height=1000` returned HTTP 422 with all 67 admitted heights. See `tools/output/images/klein-height-validator-1790976162469-94e2d682.json` and the [1.13.0 width check](#historical-non-preset-resolutions-and-preset-editing-1130). Version 1.17.0 completed this policy with the [two-model area test](#hosted-exploration-and-usable-layout-guidance-1170-2026-10-17).


## Evidence reviewed 2026-10-02

| Model | Hosted evidence | Operational conclusion |
|---|---|---|
| [Klein](https://build.nvidia.com/black-forest-labs/flux_2-klein-4b) | Successful decoded RGB JPEGs at 1024×1024, 1344×768, 768×1344, and 1568×672; guidance 1, steps 4, seed 42. Guidance 0 and `mode` received 422. JPEG data-URL array and PNG data-URL string uploads both received 422; PNG rejection mentions `example_id` / `base64`. | Only registered image model; verified non-square generation. Preset-0 editing was historical diagnostic evidence (1.13.0); feature removed in 1.14.2. Arbitrary uploads disabled. Guidance upper bound unknown; uint32 seed bound is schema evidence, not boundary probing. |
| [Dev](https://build.nvidia.com/black-forest-labs/flux_1-dev) | Hosted schema: guidance >1 through 9, default 5; steps 5–100, default 50. Prior probe: empty HTTP 504 at 302.05 s. | Probe-only candidate. No successful generation established. |
| [Schnell](https://build.nvidia.com/black-forest-labs/flux_1-schnell) | Hosted schema and live validation require guidance exactly 0; steps 1–4. Corrected probe: empty HTTP 504 at 302.20 s. | Probe-only candidate. No successful generation established. |
| [Kontext](https://build.nvidia.com/black-forest-labs/flux_1-kontext-dev) | Embedded hosted schema explicitly limits image input to `data:image/png;example_id,0` through `2`. Base64 receives `Expected: example_id, got: base64`. Hosted steps are 20–50, versus container steps 5–100. | Restricted preset-image preview, not arbitrary-image editing. Excluded from general image probes and registration. |
| Qwen Image / Edit, SD3.5 Large, NVPCB | Some cards embed FLUX Dev examples; Qwen Image is partner-labelled. Attempted NVIDIA route variants returned 404. | No verified NVIDIA-hosted route/auth contract. A 404 for guessed routes is not proof that no route exists. |

Prior request/result evidence lives under `E:/Downloads/ImageGenTest/NVIDIA NIM/`. The repository records only sanitized conclusions, not prompts, credentials, image data, or complete provider errors. A 504 establishes a gateway timeout, not its root cause or successful request admission; capacity pressure is plausible but unproven.

Dev/Schnell dimension descriptions say 1024 despite broader enums, so probe candidates stay at 1024×1024. Container-only settings must not be copied into hosted records. No candidate is added to `NIM_IMAGE_MODELS`.

## Aspect ratios and reference-image findings (1.12.0)

Version 1.12.0 defaulted to square and allowed explicit dimensions only for verified pairs. When a caller supplied `aspect_ratio`, the dimensions also had to match the local alias.

| Ratio label (width:height) | Output dimensions | Evidence |
|---|---|---|
| 1:1 | 1024×1024 | Earlier hosted success |
| 16:9 | 1344×768 | Fully decoded hosted success; approximate ratio |
| 9:16 | 768×1344 | Fully decoded hosted success; approximate ratio |
| 21:9 | 1568×672 | Fully decoded hosted success; exact ratio |

Playground templates sent width and height with reversed landscape and portrait labels. Successful non-square JPEGs contradicted the 1024-only schema descriptions. The model card listed 17 sizes, from 672×1568 to 1568×672. Unverified pairs and playground sizes stayed in probe tooling. The card described PNG and JPEG outputs. The hosted requests verified JPEG and left format selection unverified.

Five explicitly approved requests were made for 1.12.0: three non-square generations succeeded (~1.8–2.1 s), and two reference uploads received HTTP 422. Sanitized local reports are `tools/output/images/klein-aspect-edit-1790969089615-b85d29ef.json` and `klein-edit-string-1790969172874-576ccd6d.json`. No generated image bytes were saved by these probes.

Pi supports text and image input blocks. For future verified editing models, the adapter translates image blocks into the model's data-URL transport; the tool reads `inputImage` relative to `ctx.cwd`, or an absolute local path. It refuses URLs/inline data, special files, malformed containers, MIME mismatches, and oversized inputs. A 10 MiB local safety ceiling applies in addition to per-model limits; it is **not** a published NVIDIA bound. Sources are never changed. For current Klein, `inputImage` fails before reading/uploading; no capability claims arbitrary-image editing.

The playground's editing example adds `image: [reference]` to the existing URL and omits `mode`. That template alone is not proof of successful editing. Our two encodings were rejected; preset-only behavior is suggested by the validation response, but other transports are not exhaustively ruled out. Keep arbitrary-image input gated until a real upload succeeds and the edited output is compared with the source. Predefined references have separate verification below.

## Historical non-preset resolutions and preset editing (1.13.0)

Version 1.13.0 added 1024×768 and 1008×752 after both decoded at the requested sizes. That release allowed six verified pairs and mapped `4:3` to 1024×768. Later releases adopted the [dimension grid and area limit](image-generation.md#flux-3-parameters).

A hosted 422 width-validation response supplied all 67 allowed widths: **512–1568 inclusive in increments of 16**. Runtime records preserve that width rule while retaining pair validation. The self-hosted [container schema](https://docs.nvidia.com/nim/visual-genai/latest/_static/_static/yaml/flux-klein.openapi.yaml) lists the same height grid, but our validation request did not expose the hosted height enum or establish every possible combination. Do not silently promote container bounds or other grid pairs.

The hosted reference documented predefined images. One request with `image: ["data:image/png;example_id,0"]`, guidance 1, steps 4, seed 42, and no `mode` returned a decoded 1024×1024 JPEG in about 2.8 seconds. The frog turned from green to red and largely kept its pose and scene. The result differed from NVIDIA's example. The scalar form and IDs 1 through 3 remained untested. Version 1.13.0 enabled only preset 0 with square output, then 1.14.2 removed the selector.

In 1.13.0, `preset_example: 0` was accepted by the advanced tool and native `ImagesOptions.metadata`. It selected editing automatically and conflicted with local/image-block reference input. The selector is never a wire field. The catalog remains `input: ["text"]`, and `evidence.editingVerifiedAt` is reserved for arbitrary uploads; preset evidence is recorded separately per example. No source file is downloaded by runtime preset dispatch. The native image adapter and tool share translation, authentication, cancellation, artifact validation, and exclusive saving.

Evidence reports:
- `tools/output/images/klein-arbitrary-resolutions-1790971632105-2cc74ba3.json`
- `tools/output/images/klein-validator-preset-1790973765185-b5c23bc2.json`

The previews for semantic review were saved to temporary scratch space. The 1.13.0 implementation used the existing results and left `out/granite-texture.jpg` untouched. The 1.11.0 hardening release used offline checks.
