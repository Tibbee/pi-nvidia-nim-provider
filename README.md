# pi-extension-nvidia-nim

Use NVIDIA NIM in Pi for chat, vision, image generation, and text classification. The `nvidia-nim` provider adds model-specific thinking controls for 13 chat models, generates images with FLUX 3 Image Klein or FLUX.2 Klein 4B, and answers typed questions with Nemotron Decision or Perplexity Decider. You can use it alongside Pi's built-in `nvidia` provider.

See the [changelog](CHANGELOG.md) for release history.

## Install

Requires Pi 1.0.0 or later, including its `@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, and `@earendil-works/pi-tui` packages.

```bash
pi install npm:pi-extension-nvidia-nim
```

## Configure your NVIDIA key

Get a key from [build.nvidia.com](https://build.nvidia.com).

### Log in through Pi

```text
/login nvidia-nim
```

Select API-key login and paste your key. Pi stores it under `nvidia-nim` in `~/.pi/agent/auth.json`. The `nvidia` login is for Pi's built-in provider.

### Use an environment variable

For headless use, set `NVIDIA_NIM_API_KEY`. The extension also accepts `NVIDIA_API_KEY` as a fallback.

```bash
export NVIDIA_NIM_API_KEY="nvapi-..."
```

In PowerShell, use this form.

```powershell
$env:NVIDIA_NIM_API_KEY = "nvapi-..."
```

### Configure the auth file directly

For scripted setup, add this entry to `~/.pi/agent/auth.json`.

```json
{
  "nvidia-nim": { "type": "api_key", "key": "nvapi-..." }
}
```

Pi uses the stored key first. Run `/logout nvidia-nim` to switch back to environment variables.

## Quick start

### Generate an image

Codemode is a Pi tool you can enable independently of this extension. To make it available in new sessions, add it to `~/.pi/agent/settings.json` or your project's `.pi/settings.json`.

```json
{
  "defaultTools": ["+codemode"]
}
```

Keep your existing `defaultTools` entries. If you already use an explicit list of tool names, add `codemode`. If the list uses `+name` and `-name`, add `+codemode`. Start a new session after saving.

For a one-off session, run the following command.

```bash
pi --tools +codemode
```

> Use NVIDIA NIM to generate a landscape watercolor painting of a red fox in the snow. Discover the image-generation tool through codemode and save the image in ./out.

### Try a reasoning model

Pick Inkling 2 Small through `/model` or `Ctrl+P`, or run the command below. Chat works without codemode.

```bash
pi --provider nvidia-nim --model thinkingmachines/inkling-2-small --thinking minimal -p "What is 7 plus 5? Reply with only the number."
```

Choose the entry with the `nvidia-nim/` prefix. Pi should show reasoning separately and return `12`. Keep private reasoning content out of issue reports.

## Image generation

Both Klein models generate images from text, regardless of which chat model you use. Pi lists chat models in `/model` and exposes image models through codemode's image API and the `nim-generate-image` tool.

### Choose between the Klein models

| Setting | FLUX 3 Image Klein | FLUX.2 Klein 4B |
|---|---|---|
| Model ID | `black-forest-labs/flux-3-image-klein` (default) | `black-forest-labs/flux.2-klein-4b` |
| Prompt limit | 2,000 characters | 800 characters |
| Steps | 1–50, default 50 | 1–4, default 4 |
| Guidance (`cfg_scale`) | Greater than 1, up to 20. Default 3.5. | At least 1, default 1. Upper bound unverified. |
| Layout guidance | Optional `layout` rows | — |

Both models accept widths and heights from 512 to 1568 in multiples of 16, up to 1,062,400 pixels total. Each omitted dimension defaults to 1024. The tool resolves `aspect_ratio` to dimensions, including `16:9` at `1344×768`, and rejects conflicting sizes. The hosted endpoints support text-to-image. `inputImage` and legacy `preset_example` requests fail locally.

See [image parameters and examples](docs/image-generation.md#image-parameters-and-examples) for FLUX.2 selection, FLUX 3 layout, and native `models.generateImages()` usage.

### Advanced tool: `nim-generate-image`

When you ask Pi for an image with specific settings or a destination, the agent can discover `nim-generate-image` on demand. The tool validates the settings for the selected FLUX model, then sends the request through the same authenticated NVIDIA adapter as Pi's native image API.

The tool returns images to the session. When you specify a destination, it also saves the original image bytes there without overwriting existing files. Relative paths start at the session workspace. Pi displays clickable saved paths in terminals that support them and plain paths in non-interactive output.

If saving fails, the generated images stay available in the session. The client waits up to five minutes by default. Image requests use your NVIDIA quota and require an explicit retry. See the [tool reference](docs/image-generation.md#advanced-tool) for discovery, request options, and result fields.

## Chat models and thinking support

The catalog includes Inkling 2 Mini and Small, Kimi K3.1 Pro, Qwen4 35B A3B, MiniMax M3.1 Flash, GLM-5.3 Flash, Step 5 Preview, Laguna XS 2.1, and five Nemotron models (3 Nano Omni, 3 Ultra, 3.5 Bolt E4B, 3.5 Lightning, and 3.5 Super VL).

Pi's thinking options depend on the model. Both Inkling 2 models offer `minimal`, `low`, `medium`, `high`, `xhigh`, and `max`. Nemotron 3.5 Super VL offers `off`, `low`, and `high`. For request formats, streaming results, and tool-call evidence, see the [verified compatibility matrix](docs/chat-model-notes.md#verified-compatibility-matrix).

Reasoning and the final answer share the output budget. Pi fits requests into the remaining context, and NVIDIA supplies sampling defaults unless the caller sets them.

## Decision model

Nemotron 3.5 Decision 8B and Perplexity Decider v1.3 answer yes/no questions, choose among labels, and score text. With codemode enabled, agents call either model through `models.classify()` using the same NVIDIA credentials as chat. Pi lists both under `classifier`. [Decider example](docs/chat-model-notes.md#perplexity-decider-v13)

## Which NVIDIA provider should I use?

Pi's built-in `nvidia` provider is enough for basic chat. Choose `nvidia-nim` for the extension's image generation, per-model thinking controls, and compatibility fixes. See the [historical comparison snapshot](docs/chat-probe-history.md#comparison-with-pis-built-in-nvidia-provider) for earlier catalog and request differences.

## Troubleshooting

| Symptom | What to check |
|---|---|
| Authentication fails | Check the stored `nvidia-nim` key first, then `NVIDIA_NIM_API_KEY` and `NVIDIA_API_KEY`. |
| A model or thinking level is missing | Check the `nvidia-nim/` prefix and confirm the exact hosted model ID on NVIDIA's model page. Use the [comparison tool](#compare-with-pis-built-in-provider) to see the thinking levels Pi exposes. |
| Plain `404 page not found` | Check the exact model ID and route. |
| `404` with `Function '<uuid>': Not found for account` | The route resolved to a function, but the account could not invoke it. Check access on the model page. Newly launched routes can respond intermittently. |
| `410 Gone` with an explicit end-of-life notice | NVIDIA retired the named hosted endpoint. |
| `429` | Wait for the rate limit to clear or try another model. The image tool reports `retry-after` when NVIDIA provides it. |

An authenticated completion tests account access. `GET /v1/models` reports a catalog that can omit callable models or list routes your account cannot use. See [hosted access errors](docs/chat-model-notes.md#hosted-access-errors) for the account-specific response and follow-up checks.

### Handling transient NIM 429 errors

Pi 1.8.0 supports this optional example in `~/.pi/agent/settings.json`. The turn retry delays are 2, 4, 8, and 16 seconds. The nested `provider` block enables one extra HTTP request retry and rejects a server-requested wait over 60 seconds. Pi defaults to zero provider retries and recommends keeping that default unless you need request-level retries. [Pi retry settings](https://github.com/earendil-works/pi/blob/v1.8.0/packages/coding-agent/docs/settings.md#network-and-retries)

```json
{
  "retry": {
    "enabled": true,
    "maxRetries": 4,
    "baseDelayMs": 2000,
    "provider": {
      "maxRetries": 1,
      "maxRetryDelayMs": 60000
    }
  }
}
```

Use `NIM_DEBUG=1` when diagnosing a request. Remove prompts and other sensitive data before sharing logs.

## Development and verification

The extension uses Pi's `openai-completions` streaming for chat, `nvidia-nim-images` for images, and Pi's System One adapter for classification. Chat compatibility comes from the first matching rule in `config/model-families.ts` and `before_provider_request`. Keep chat, image, and classifier models when rebuilding `PROVIDER_MODEL_CONFIGS` in `index.ts`.

See [image probe notes](docs/image-generation.md) and [chat model notes](docs/chat-model-notes.md) for hosted evidence. Check the [hosted chat watchlist](docs/chat-model-notes.md#hosted-chat-watchlist) during a catalog refresh.

### Probe a chat model

Run this from the extension checkout with an NVIDIA credential. The probe reports results without writing keys, prompts, or full responses. Use `--cases` to narrow the probe and `--timeout-ms` to set its deadline.

```bash
npm run probe -- --model=z-ai/glm-5.3-flash --output=glm-5.3-probe.json
```

### Compare with Pi's built-in provider

Compare both catalogs against your installed Pi. The report reads local data and shows thinking levels, image capabilities, and recorded evidence for tool calls.

```bash
npm run compare:pi -- \
  --json-output=tools/output/pi-nvidia-compare.json \
  --markdown-output=tools/output/pi-nvidia-compare.md
```

Use `--capabilities-only` for the table by itself. Filters combine in both Markdown and JSON output.

```bash
npm run compare:pi -- --capabilities-only --catalog=extension --image=generation
npm run compare:pi -- --capabilities-only --image=vision --thinking=max --tools=probe-verified
npm run compare:pi -- --capabilities-only --model=nemotron --tools=documented
```

Run `npm run compare:pi -- --help` for every filter. If Pi is installed separately, set `PI_NODE_MODULES` or pass `--provider=<absolute file URL>`. In PowerShell, use `npm.cmd` to pass the flags through.

### Audit retirements without treating outages as removal evidence

```bash
npm run audit:retirements -- --output=tools/output/retirement-audit.json
```

The audit sends one short chat request per model. Keep `404`, `429`, `5xx`, and timeouts as inconclusive. Record future retirement notices until they take effect. Once NVIDIA confirms an effective retirement, update the generator's retired IDs and run `npx tsx tools/fetch_nim_metadata.ts --prune-retired`. Pruning needs no credential and leaves unrelated metadata in place.
