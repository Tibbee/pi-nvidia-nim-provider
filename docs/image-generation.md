# NVIDIA NIM image generation

Both Klein models generate images from text through Pi's authenticated `nvidia-nim-images` adapter. For installation and a prompt you can give to Pi, see the [README quick start](../README.md#generate-an-image).

## Image parameters and examples

FLUX 3 Image Klein is the default. Choose FLUX.2 Klein 4B for its lower step count and shorter prompts. See the [model settings side by side](../README.md#choose-between-the-klein-models).

### Select FLUX.2 Klein 4B

```js
// FLUX.2: resolves steps 4 and guidance 1 independently of FLUX 3.
const result = await tools.nim_generate_image({
  model: "black-forest-labs/flux.2-klein-4b",
  prompt: "A watercolor fox in the snow",
  saveDir: "out",
});
```

### FLUX 3 layout guidance

Give each element an `<id>` in the caption and a matching row with `id`, `desc`, and a positive-area `[top,left,bottom,right]` box on an integer grid from 0 to 1000. FLUX 3 appends up to 20 rows as JSON inside the prompt, so the caption and rows share the 2,000-character limit. Native callers pass the same rows in `ImagesOptions.metadata.layout`.

```js
const result = await tools.nim_generate_image({
  prompt: "A clean flat graphic on white with a red square <red_square> and a blue circle <blue_circle>.",
  layout: [
    { id: "red_square", bbox: [300, 75, 625, 400], desc: "One solid red square." },
    { id: "blue_circle", bbox: [300, 600, 625, 925], desc: "One solid blue circle." },
  ],
  seed: 42,
  saveDir: "out",
});
```

Placement is approximate. Square boxes worked better in the hosted probes, where tall boxes sometimes stretched or clipped shapes. The tool rejects `layout` for FLUX.2, which failed the reversed-layout test. [Hosted layout findings](image-probe-history.md#hosted-exploration-and-usable-layout-guidance-1170-2026-10-17)

### Native usage (codemode)

```js
// @options: {"timeout_ms": 300000}
const painter = await models.getModelOfType("image", "nvidia-nim", "black-forest-labs/flux-3-image-klein");
const result = await models.generateImages(painter, {
  input: [{ type: "text", text: "A watercolor painting of a red fox in the snow" }],
});
if (result.stopReason !== "stop") return result.errorMessage;
for (const block of result.output) {
  if (block.type === "image") image(block);
  else text(block.text);
}
```

The native adapter returns image blocks with detected JPEG, PNG, or WebP MIME types. Its diagnostic text blocks carry per-artifact seeds and warnings about dropped artifacts. For file saving and advanced options, agents use `nim-generate-image`.

### FLUX 3 parameters

| Parameter | Accepted | Default | Evidence |
|-----------|----------|---------|----------|
| `prompt` | non-empty text, maximum 2,000 characters | required | hosted-schema limit confirmed by live 422 |
| `width`, `height` | 512 to 1568 inclusive, in multiples of 16. **Width × height ≤ 1,062,400** | `1024×1024` | Both models generated and decoded an 800×1328 image at the area limit. |
| `layout` | optional rows `{id,bbox,desc}`; caption must include every `<id>` | omitted | approximate FLUX 3 placement observed in opposite-layout probes; compiles into prompt |
| `aspect_ratio` | `1:1`, `4:3`, `16:9`, `9:16`, `21:9` | omitted (square) | Pi-side aliases for fixed dimensions. The 16:9 and 9:16 mappings are approximate. |
| `steps` | `1` to `50` | `50` | Generation succeeded at `50`. An HTTP 422 confirmed the cap. |
| `samples` | `1` | `1` | documented `1` only; `1` tested |
| `seed` | integer `0` to `4294967295` (`0` = random) | omitted (random) | The schema specifies uint32. A live response echoed `42` per artifact. |
| `cfg_scale` | > `1` and ≤ `20` | `3.5` | Schema bounds. Live generation tested `3.5`. |

Both models use the same size grid and area limit. A 1536×672 image passes local validation. At 1536×864 or 1568×1568 the area is too large. With no ratio, omitted dimensions default independently to 1024. The client rejects explicit `null` or conflicting sizes before dispatch. It sends the resolved dimensions and leaves retries to the caller.

### Advanced tool

Pi registers `nim-generate-image` as deferred. Agents can find it through codemode with `searchTools("image")`, `describeTool("nim-generate-image")`, or `ALL_TOOLS`. Pi also exposes it through `tool_search`, `--tools nim-generate-image`, or `defaultTools`.

```js
// @options: {"timeout_ms": 300000}
const result = await tools.nim_generate_image({
  prompt: "A watercolor painting of a red fox in the snow",
  aspect_ratio: "16:9", // landscape 1344x768; omit for square
  seed: 42,
  steps: 50,
  cfg_scale: 3.5,
  saveDir: "out",
});
if (result.isError) return result.errorMessage ?? result.saveError;
return result.savedPaths;
```

### Saving and errors

The tool accepts `prompt`, `model`, `width`, `height`, `aspect_ratio`, `layout`, `seed`, `steps`, `cfg_scale`, `saveDir`, and `fileName`. Set `saveDir` to write the images. The tool resolves relative paths from the session workspace and protects existing files. It returns resolved settings and absolute `savedPaths`, with clickable paths in interactive Pi and plain paths in non-interactive output.

Files keep their original bytes and use a matching extension (`.jpg`, `.jpeg`, `.png`, or `.webp`). Saved successes are numbered in order (`shot-1.jpg`, `shot-2.jpg`) even if some provider artifacts were dropped. Metadata keeps the original indices.

Invalid settings throw a validation error. Failed generation returns `errorMessage`. Failed saving returns `saveError` and keeps the images in the result. Cancellation returns `stopReason: "aborted"`. A request that reaches the five-minute default timeout gets its own error.

The client reports `401` and `403` as structured authentication errors, includes server validation details on `422`, and surfaces `retry-after` on `429` when NVIDIA sends it. On `5xx` it includes the request ID. Diagnostic logs record model, status, and counts and exclude prompts, credentials, and provider error bodies.

### Request and output handling

The adapter honours the resolved `baseUrl`, authentication endpoint overrides, and configured headers, including header-only credentials. The same NVIDIA account and key cover chat and images. Pi applies `models.json` `modelOverrides` to chat models.

The model ID goes in the URL. The adapter sends the text as `prompt` and omits `model`, `mode`, and `aspect_ratio` from the body. The registered models accept text-to-image only. Image uploads, multiple references, negative prompts, format selection, compression, and dedicated seamless-generation controls are unavailable. Image calls count toward the account's quota. NVIDIA reports no image usage or cost, so zero catalog pricing means the cost is unreported.

Each artifact needs `finishReason: "SUCCESS"`, canonical base64, and a structurally complete JPEG, PNG, or static WebP container. Runtime checks inspect the container. The adapter drops malformed, filtered, or unsupported artifacts, keeps valid siblings, and reports why if every artifact fails.

## Maintained probe workflow

```bash
# Default: offline dry run, no credentials/decoder/network or file writes needed
npm run probe:images -- --model=black-forest-labs/flux.1-schnell
npm run probe:images -- --model=black-forest-labs/flux.1-dev --steps=5
npm run probe:images -- --aspect_ratio=16:9
# Grid dimensions: offline validation by default
npm run probe:images -- --width=1536 --height=672
# Optional curated model-card/playground pair filter (not needed for grid sizes):
npm run probe:images -- --candidate-dimensions --width=688 --height=1504
# Offline input validation for an unverified editing transport (reads local file):
npm run probe:images -- --input-image=out/granite-texture.jpg --image-transport=data-url-array

# Explicit live opt-in, ONE inference request; no automatic retries
# Requires your approval/quota, NVIDIA_NIM_API_KEY (or NVIDIA_API_KEY), and Photon.
# Optional: resolve the decoder from the installed Pi environment.
PI_NODE_MODULES=E:/Munka/Node/Tools/node_modules npm run probe:images -- --live --model=black-forest-labs/flux.1-schnell
```

For FLUX 3 layouts, run `npm run probe:images -- --layout-file=layout.json --prompt="A red square <red_square>."` offline. The layout file limit is 64 KiB, and the caption must name every ID. Add `--live` for one hosted request. Reports record the row count and compiled prompt length.

Live probes require an NVIDIA key and the `@silvia-odwyer/photon-node` pixel decoder. Use the decoder from an installed Pi or install it separately for the probe. The extension runtime has no decoder dependency.

Options use `--name=value`. Run `npm run probe:images -- --help` for the full list. Use `--candidate-dimensions` to restrict checks to curated card or playground pairs. For Klein reference-image probes, choose `--image-transport=data-url-array` for a JSON array or `--image-transport=data-url-string` for one string. `--input-image` reads a local file even in a dry run, and the report keeps only its format and byte count.

Offline probes write a report only if you pass `--output`. Live probes write a new JSON report under `tools/output/images/` by default. Reports never overwrite files and contain source references, settings, status, duration, counts, decoded dimensions, and verification flags. They omit prompts, credentials, images, raw responses, and error details.

`generationVerified` requires HTTP 200 and normalized artifacts that decode to the requested dimensions. Empty successes, filtered artifacts, malformed bytes, and HTTP 504 do not qualify. The 325-second client timeout leaves time to observe the roughly 302-second gateway timeout. Set `--timeout-ms` to change the client deadline. The gateway enforces its own deadline. Editing requires a manual source/result comparison, so the report leaves `editingSemanticsReviewed` false.

Use the hosted schema and live results for preview limits. Container schemas can describe a different transport, and hosted validation has disagreed with the published Klein guidance settings. Record the schema, probe date, settings, and discrepancies in `models/image-models.ts`. After a successful generation through an implemented transport, update the record and regressions, bump the version, and deploy. `metadata.json` is generated for chat.

The adapter has bounded local-file input and data-URL string or array transport for future editing models. Register editing only after a hosted upload succeeds with known fields and limits. Asset-ID and generic preset-only native transports remain unimplemented. See the [image generation probe history](image-probe-history.md) for the upload tests and former preset support.

## Verification

- `npm test` covers chat regressions and image normalization, saving, hardening, probes, aspect ratios and editing, preset removal, and the dimension grid. It checks all 4,489 grid combinations offline, including ratio orientation, conflicts, and verified pairs. The fixtures use genuine 1×1 JPEG, PNG, and WebP files and cover native translation, input validation, bounded file reads, and probe isolation.
- `PI_NODE_MODULES=E:/Munka/Node/Tools/node_modules npm run test:pi-images` checks installed-Pi registration and argument validation with dummy credentials, temporary configuration, and a fetch stub. It covers model and provider headers, header-only auth, endpoint overrides, and tool artifact details.
- `npm pack --dry-run` lists the packaged adapter, capability records, and probe tools.

Runtime validation detects obvious truncation. Full pixel decoding happens in probes. Cancellation handles late hook rejections, and instrumentation hooks must cooperate to stop their own side effects.
