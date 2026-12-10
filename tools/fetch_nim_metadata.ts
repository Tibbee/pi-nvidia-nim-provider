import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { NIM_DECIDER_MODEL } from "../models/classifier-models";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const NVIDIA_API_KEY = process.env.NVIDIA_NIM_API_KEY ?? process.env.NVIDIA_API_KEY;

const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";
const BUILD_BASE_URL = "https://build.nvidia.com";
// ReadMe-hosted reference. Still the only spec source for older cards, but it
// no longer covers every listed model: the derived
// minimaxai-minimax-m3.1-flash slug answers 404 here while the build page has
// its spec, and deepseek-v4.1-flash only resolves under the nvidia- org slug
// (nvidia-deepseek-v4_1-flash), which the ID-derived slug never produces.
const DOCS_REFERENCE_BASE_URL = "https://docs.api.nvidia.com/nim/reference";
// NVIDIA moved the per-model API reference onto the build pages in November
// 2026 (`/<slash-slug>/apireference`, markdown twin at `.md`, `updated`
// frontmatter). It carries an OpenAPI spec in the same RSC payload the
// modelcard uses, and it covers models the ReadMe site never added.
const OUTPUT_FILE = path.join(__dirname, "../models/metadata.json");

const DEFAULT_BATCH_SIZE = 3;
const DEFAULT_DELAY_MS = 800;

const getNumericArg = (prefixes: string[], def: number): number => {
  for (const p of prefixes) {
    const arg = process.argv.find(a => a.startsWith(p));
    if (arg) {
      const val = arg.split("=")[1]?.trim();
      const n = val ? parseInt(val, 10) : NaN;
      if (!isNaN(n) && n > 0) return n;
    }
  }
  return def;
};

const verbose = process.argv.includes("--verbose");

// Deprecated flags — kept as no-ops for backward compatibility
if (process.argv.includes("--cards")) {
  console.warn("Note: --cards is no longer supported (NVIDIA docs site changed). Using modelcard pages instead.");
}
const _resumeMode = process.argv.includes("--resume");
const fullMode = process.argv.includes("--full");
const updateMode = process.argv.includes("--update");
const pruneRetired = process.argv.includes("--prune-retired");

const singleModel = process.argv
  .find(arg => arg.startsWith("--model=") || arg.startsWith("-m=") || arg.startsWith("--model-name="))
  ?.replace(/^--?model[=-]?/, "");
const explicitOutput = process.argv
  .find(arg => arg.startsWith("--output=") || arg.startsWith("-o="));
const outputFile = explicitOutput
  ? explicitOutput.replace(/^--?output[=-]?/, "")
  : singleModel && !updateMode
    ? `test-${singleModel.replace(/\//g, "-")}.json`
    : OUTPUT_FILE;

if (updateMode && !singleModel) {
  console.error("Error: --update requires --model=<model-id>.");
  process.exit(1);
}

const BATCH_SIZE = getNumericArg(["--batch-size="], DEFAULT_BATCH_SIZE);
const DELAY_MS   = getNumericArg(["--delay="], DEFAULT_DELAY_MS);

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

type ModelCategory = "chat" | "code" | "reasoning" | "embedding" | "vision" | "guard" | "other";
type ToolCallFormat = "openai" | "hermes" | "mistral" | "llama" | "other";

interface ModelMetadata {
  id: string;
  owned_by: string;
  contextWindow?: number;
  maxOutputTokens?: number;
  inputModalities: string[];
  supportsVision?: boolean;
  supportsReasoning?: boolean;
  thinkingFormat?: string;
  thinkingLevelMap?: Record<string, string | null>;
  reasoningEffortValues?: string[];
  reasoningEffortDefault?: string;
  reasoningBudget?: number;
  supportsToolCalling?: boolean;
  toolCallFormat?: ToolCallFormat;
  supportsStructuredOutput?: boolean;
  recommendedTemperature?: number;
  recommendedTopP?: number;
  exampleRequestExtra?: Record<string, unknown>;
  modelCategory: ModelCategory;
}

const INTERNAL_SCRAPE_KEYS = new Set([
  "discovered_at", "card_fetched", "build_fetched",
  "supportsSystemPrompt", "supportsFIM", "fimTokens",
  "supportsParallelToolCalls", "isMoE", "speedTier",
  "totalParams", "activeParams", "recommendedTopK",
  "labels", "description", "shortDescription",
]);

const EXTRA_FULL_MODE_FIELDS = new Set([
  "owned_by", "inputModalities", "modelCategory",
  "supportsToolCalling", "toolCallFormat",
  "supportsStructuredOutput", "recommendedTemperature", "recommendedTopP",
  "reasoningEffortDefault",
]);

function stripUnusedFields(results: ModelMetadata[]): ModelMetadata[] {
  for (const entry of results) {
    for (const key of INTERNAL_SCRAPE_KEYS) delete (entry as any)[key];
    if (!fullMode) {
      for (const key of EXTRA_FULL_MODE_FIELDS) {
        delete (entry as any)[key];
      }
    }
  }
  return results;
}

// ─────────────────────────────────────────────────────────────
// Fallback limits (unchanged)
// ─────────────────────────────────────────────────────────────

function getYardstickFallback(modelId: string): { contextWindow?: number; maxOutputTokens?: number } {
  const families: { re: RegExp; ctx?: number; out?: number }[] = [
    { re: /meta\/muse-glimmer/i, ctx: 131072, out: 131072 },
    { re: /nemotron-3\.5-lightning/i, ctx: 1048576, out: 32768 },
    { re: /llama-3\.[123]/i, ctx: 131072, out: 8192 },
    { re: /llama-3\.3/i, ctx: 131072, out: 8192 },
    { re: /llama3/i, ctx: 131072, out: 8192 },
    { re: /gemma-4/i, ctx: 131072, out: 8192 },
    { re: /mistral-nemotron/i, ctx: 131072, out: 8192 },
    { re: /deepseek-v4/i, ctx: 1000000, out: 16384 },
    // Inkling's upstream config declares a 1M-token context window.
    { re: /thinkingmachines\/inkling/i, ctx: 1048576, out: 16384 },
    // GLM 5.3+ carries a 1,048,576-token context and a 128K upstream generation
    // cap; the build card omits max_tokens.maximum, so these fallbacks hold the
    // version-aware values. Legacy GLM-5.x (retired) keeps the 1M/128K shape.
    { re: /^z-ai\/glm-5\.[3-9]/, ctx: 1048576, out: 131072 },
    { re: /^z-ai\/glm-5(?:\.[0-2])?$/, ctx: 1000000, out: 131072 },
    { re: /nemotron-3-super/i, ctx: 1000000, out: 32768 },
    { re: /nemotron-mini/i, ctx: 4096, out: 4096 },
    { re: /nemotron-nano/i, ctx: 4096, out: 4096 },
    { re: /step-3\.7/i, ctx: 256000, out: 262144 },
    { re: /nemotron-3-ultra-550b/i, ctx: 1000000, out: 32768 },
    { re: /minimax-m3/i, ctx: 1000000, out: 16384 },
    { re: /gpt-oss/i, ctx: 131072, out: 4096 },
  ];

  for (const f of families) {
    if (f.re.test(modelId)) return { contextWindow: f.ctx, maxOutputTokens: f.out };
  }
  return {};
}

const FALLBACK_LIMITS_MAP: Record<string, { contextWindow?: number; maxOutputTokens?: number }> = {
  // User-selected 1M context trial, 2026-10-25, following the model card.
  // The hosted listing advertises 262144; acceptance above it is unverified.
  // Preserve this override on refresh while real-work testing is in progress.
  "minimaxai/minimax-m3.1-flash": { contextWindow: 1000000, maxOutputTokens: 65536 },
  // Hosted build configuration verified 2026-10-25.
  "nvidia/nemotron-3.5-bolt-e4b": { contextWindow: 65536, maxOutputTokens: 32768 },
  // Hosted playground configurations, 2026-10-17. Super VL's upstream 1M
  // architecture differs from the hosted function's configured 262144 window.
  "stepfun-ai/step-5-preview": { contextWindow: 1048576, maxOutputTokens: 131072 },
  "nvidia/nemotron-3.5-super-vl-120b-a12b": { contextWindow: 262144, maxOutputTokens: 131072 },
  // GLM-5.3-Flash has no build page at all (only the Flash-free GLM-5.3 card
  // exists), so the slug resolver cannot find a spec for it. Upstream documents
  // image/video input and the same 1M context / 128K generation cap.
  "z-ai/glm-5.3-flash": { contextWindow: 1048576, maxOutputTokens: 131072 },
  // The 11B endpoint accepted an 8192-token allowance through the shared
  // chat route on 2026-10-21, matching NVIDIA's model-specific API reference.
  // Pi 1.3.0's bundled 4096 value is a catalog default, not a hosted bound.
  "meta/llama-3.2-11b-vision-instruct": { contextWindow: 128000, maxOutputTokens: 8192 },
  "meta/llama-3.2-90b-vision-instruct": { contextWindow: 128000, maxOutputTokens: 8192 },
  // Kimi K3 is officially listed since 2026-08-28 and the card reports
  // contextWindow 1048576 / maxOutputTokens 65536 / reasoningEffort low,
  // high, max — these fallback values now mirror that card and are only
  // used if a future card fetch fails.
  "moonshotai/kimi-k3": { contextWindow: 1048576, maxOutputTokens: 65536 },
  "moonshotai/kimi-k3.1-pro": { contextWindow: 1048576, maxOutputTokens: 65536 },
  // Non-picker (filtered) entries that the yardstick no longer matches.
  "ibm/granite-34b-code-instruct": { contextWindow: 131072, maxOutputTokens: 8192 },
  "ibm/granite-8b-code-instruct": { contextWindow: 131072, maxOutputTokens: 8192 },
  "nvidia/nemotron-4-340b-reward": { contextWindow: 4096, maxOutputTokens: 4096 },
  "nvidia/nv-embedqa-mistral-7b-v2": { contextWindow: 32768, maxOutputTokens: 8192 },
  // DeepSeek V4.1-Flash's card publishes the full 1,048,576-token combined
  // window (matching the API reference) and a 262,144-token max_tokens default.
  "deepseek-ai/deepseek-v4.1-flash": { contextWindow: 1048576, maxOutputTokens: 262144 },
  // Mistral Large 4's hosted card reports a 262,144-token context, although
  // NVIDIA's API reference and the vendor card describe a 1M combined window.
  // Register the hosted configuration; no request above 262K has been tested.
  "mistralai/mistral-large-4-1t-a52b": { contextWindow: 262144, maxOutputTokens: 131072 },
  // NVIDIA's hosted model card and API reference.
  "thinkingmachines/inkling-2-small": { contextWindow: 1000000, maxOutputTokens: 131072 },
  "thinkingmachines/inkling-2-mini": { contextWindow: 1000000, maxOutputTokens: 131072 },
};

// Some cards publish max_tokens.maximum as the whole combined input+output
// window. That bounds the parameter, not an achievable output budget: prompt
// and completion share the window, so a cap equal to it leaves no room for the
// prompt it must accompany (nothing stops a client from asking for more output
// than the remaining context can hold). Pi sizes requests with its own
// `contextWindow - prompt - safety` clamp, so the shipped cap should describe
// the endpoint's real operating point instead. The card's own default is that
// operating point — the value the endpoint uses when the caller does not
// choose — and for DeepSeek V4.1-Flash it is 262,144, matching NVIDIA's
// "max_tokens of at least 256K" recommendation.
const MAX_OUTPUT_TOKEN_OVERRIDES: Record<string, number> = {
  // Bolt's schema maximum equals its entire shared context. A 32K operating
  // allowance leaves input room and was accepted by the hosted public ID.
  "nvidia/nemotron-3.5-bolt-e4b": 32768,
  // Step's 4096 API default can be exhausted by its always-on reasoning.
  // Use a 128K operating budget, accepted by the hosted route on 2026-10-21.
  // This is not the published 1M combined-window parameter maximum; Pi
  // independently fits each request to its remaining context.
  "stepfun-ai/step-5-preview": 131072,
  "deepseek-ai/deepseek-v4.1-flash": 262144,
  // Mistral Large 4's published 262,144 max_tokens ceiling equals its whole
  // hosted context. The hosted route admitted 262,144 on 2026-10-30; use
  // 131,072 as the operating allowance so a request still has input room.
  "mistralai/mistral-large-4-1t-a52b": 131072,
  // The hosted Mini endpoint admitted this allowance on a short request.
  "thinkingmachines/inkling-2-mini": 131072,
};

const RETIRED_MODEL_IDS = new Set<string>([
  // Confirmed twice by explicit hosted HTTP 410 end-of-life notices on 2026-11-30.
  // Effective dates and the complete sweep are recorded in docs/chat-model-notes.md.
  "deepseek-ai/deepseek-v4.1-flash",
  "google/diffusiongemma-26b-a4b-it",
  "google/gemma-4-31b-it",
  "meta/llama-3.2-11b-vision-instruct",
  "meta/llama-3.2-90b-vision-instruct",
  "meta/muse-glimmer-30b",
  "nvidia/nemotron-3-super-120b-a12b",
  "openai/gpt-oss-20b",
  // Explicit hosted HTTP 410 retirement response, checked 2026-11-03.
  "z-ai/glm-5.3",
  // Explicit HTTP 410 + past NVIDIA card notices, checked 2026-10-17.
  "mistralai/mistral-nemotron",
  "moonshotai/kimi-k3",
  // Retired 2026-08/09 (HTTP 410 Gone) — the catalog drops these, but the
  // /modelcard page keeps answering 200, so filter them by ID as well.
  "stepfun-ai/step-3.7-flash",
  "nvidia/nemotron-3-nano-30b-a3b",
  "openai/gpt-oss-120b",
  "minimaxai/minimax-m3",
  "deepseek-ai/deepseek-v4-pro-0813",
  // End of life 2026-09-21T08:00:00Z — answers 410 Gone with that date, and
  // dropped from /v1/models. Its build card still answers 200, so the ID filter
  // (not the card) keeps a refresh from resurrecting it.
  "deepseek-ai/deepseek-v4-flash-0731",
  "meta/llama-3.1-70b-instruct",
  "meta/llama-3.1-8b-instruct",
  "meta/llama-3.2-1b-instruct",
  "meta/llama-3.2-3b-instruct",
  "meta/llama-3.3-70b-instruct",
  "nvidia/llama-3.1-nemotron-nano-8b-v1",
  "nvidia/llama-3.1-nemotron-nano-vl-8b-v1",
  "nvidia/llama-3.3-nemotron-super-49b-v1",
  "nvidia/llama-3.3-nemotron-super-49b-v1.5",
  "nvidia/nemotron-mini-4b-instruct",
  "nvidia/nemotron-nano-12b-v2-vl",
  "nvidia/nvidia-nemotron-nano-9b-v2",
  "microsoft/phi-4-mini-instruct",
  "microsoft/phi-4-multimodal-instruct",
  "nvidia/nemotron-3-content-safety",
  "nvidia/nemotron-content-safety-reasoning-4b",
  "thinkingmachines/inkling",
  "z-ai/glm-5.2",
  // Listed in /v1/models but every chat request answers 404 "Function ...:
  // Not found for account" (dead routing, not an announced EOL).
  "moonshotai/kimi-k2.6",
  "nvidia/nemotron-nano-3-30b-a3b",
  "google/gemma-3-4b-it",
  "google/gemma-3-12b-it",
  "mistralai/mistral-7b-instruct-v0.3",
  "nvidia/llama-3.1-nemotron-70b-instruct",
  "nvidia/llama-3.1-nemotron-51b-instruct",
  "nvidia/llama-3.1-nemotron-ultra-253b-v1",
  "nvidia/nemotron-4-340b-instruct",
  "nvidia/vila",
]);

// ─────────────────────────────────────────────────────────────
// Fetch utilities
// ─────────────────────────────────────────────────────────────

async function fetchWithRetry(url: string, options?: RequestInit, retries = 3, backoff = 2000): Promise<Response> {
  const headers: Record<string, string> = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Cache-Control": "max-age=0",
    ...(options?.headers as Record<string, string> || {}),
  };

  for (let i = 0; i < retries; i++) {
    const res = await fetch(url, { ...options, headers });
    if (res.ok) return res;
    if (verbose) {
      console.log(`  ⚠ fetch attempt ${i + 1}/${retries} failed: ${url} → ${res.status} ${res.statusText}`);
    }
    if (res.status === 429 && i < retries - 1) {
      const delay = backoff * (i + 1);
      if (verbose) console.log(`  ⏳ backing off ${delay}ms before retry…`);
      await new Promise(r => setTimeout(r, delay));
      continue;
    }
    break;
  }
  return fetch(url, options);
}

async function fetchModelIds(apiKey: string): Promise<{ id: string; owned_by: string }[]> {
  console.log("Fetching model IDs from NVIDIA NIM API...");
  const response = await fetch(`${NIM_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch models: ${response.status} ${response.statusText}`);
  }
  const data = await response.json() as any;
  return data.data.map((m: any) => ({ id: m.id, owned_by: m.owned_by }));
}

// ─────────────────────────────────────────────────────────────
// OpenAPI spec extraction from Next.js App Router RSC payload
// ─────────────────────────────────────────────────────────────

/**
 * Extract the full OpenAPI spec JSON from a build.nvidia.com modelcard page.
 *
 * The modelcard page uses Next.js App Router which embeds data via
 * `self.__next_f.push([1,"...escaped JSON..."])`. The OpenAPI spec is
 * nested inside the RSC payload as `"openAPISpec":{...}`.
 *
 * We find the marker in the raw HTML, locate the start of the JSON value,
 * and carefully track brace depth to extract the complete object.
 */
function extractJsonObjectAfterMarker(html: string, marker: string): any | null {
  const markerIndex = html.indexOf(marker);
  if (markerIndex === -1) return null;

  const valueStart = html.indexOf("{", markerIndex + marker.length);
  if (valueStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = valueStart; i < html.length; i++) {
    const char = html[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth++;
    } else if (char === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(valueStart, i + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

/** Extract the OpenAPI schema embedded by the ReadMe-powered API docs. */
function extractDocsOpenApiSpec(html: string): any | null {
  const marker = html.match(/"api":\{"method":"post","path":"\/(?:v1\/)?chat\/completions","schema":/)?.[0];
  return marker ? extractJsonObjectAfterMarker(html, marker) : null;
}

function extractOpenApiSpec(html: string): any | null {
  // Look for `"openAPISpec":{` in the RSC payload.
  // In the raw HTML, property names appear as: \"openAPISpec\"
  const marker = '\\"openAPISpec\\"';
  const idx = html.indexOf(marker);
  if (idx === -1) return null;

  // Find the value start: the `{` after `"openAPISpec":`
  const colonPos = html.indexOf(":", idx + marker.length);
  if (colonPos === -1) return null;
  const valueStart = html.indexOf("{", colonPos);
  if (valueStart === -1) return null;

  // Walk through the HTML tracking brace depth.
  // The payload uses escaped quotes \" for JSON strings, so we must
  // skip braces inside string values.
  let depth = 0;
  let inStr = false;
  let end = valueStart;

  for (let i = valueStart; i < html.length; i++) {
    const c = html[i];

    // Handle escape sequences: \\ or \"
    if (inStr && c === "\\") {
      // Skip the next character (it's escaped)
      i++;
      continue;
    }

    // Toggle string state on unescaped quotes
    if (c === '"') {
      // In the RSC payload, JSON string content uses \" not plain "
      // But object boundaries use unescaped { }
      // So a bare " toggles string state only when NOT preceded by \
      if (i === 0 || html[i - 1] !== "\\") {
        inStr = !inStr;
      }
      continue;
    }

    if (inStr) continue;

    if (c === "{") depth++;
    if (c === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }

  if (depth !== 0) return null;

  const raw = html.substring(valueStart, end);

  // The extracted JSON may have escaped quotes \" that need to be unescaped
  // for valid JSON parsing
  try {
    return JSON.parse(raw);
  } catch {
    // If parsing fails, try unescaping first
    try {
      const unescaped = raw.replace(/\\(["\\/])/g, "$1");
      return JSON.parse(unescaped);
    } catch {
      return null;
    }
  }
}

/**
 * Extract context window size from modelcard page text.
 * Patterns observed across NVIDIA build.nvidia.com modelcard pages:
 *   - "Input context length: 131,072 tokens"
 *   - "long context support up to 512K"
 *   - "Context Length (ISL): 256K"
 *   - "Context Length: 256k"
 *   - "1M-token context" / "1M context"
 *   - "context length up to 128K"
 *   - "maximum context length is 8192"
 */
function extractContextFromPageText(html: string): number | undefined {
  // Strip script/style content to avoid noise
  const text = html
    .replace(/<script[^>]*>[^<]*<\/script>/gi, " ")
    .replace(/<style[^>]*>[^<]*<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&\w+;/g, " ")
    .replace(/\s+/g, " ");

  // Priority-ordered patterns — K-suffixed patterns first to avoid
  // matching bare numbers that are actually K values
  const patterns: { re: RegExp; multiplier: number }[] = [
    // Most explicit patterns first — labeled context length fields
    // "Input context length: 131,072 tokens" — explicit number with commas
    { re: /Input context length:\s*([\d,]+)\s*tokens/i, multiplier: 1 },
    // "Context Length (ISL): 256K" / "Context Length: 256k"
    { re: /Context Length\s*(?:\(ISL\))?:\s*([\d,]+)\s*[Kk]/i, multiplier: 1024 },
    // "Context Length (ISL): 1M"
    { re: /Context Length\s*(?:\(ISL\))?:\s*([\d,]+)\s*M\b/i, multiplier: 1024 * 1024 },
    // "Context Length (ISL): 262,144" — with comma (no K suffix)
    { re: /Context Length\s*(?:\(ISL\))?:\s*([\d,]+)(?:\s*\(\d+k?\))?/i, multiplier: 1 },
    // "context length up to 128K" / "long context support up to 512K"
    { re: /(?:long\s+)?context\s+(?:length|support|window|size).{0,30}?up\s+to\s+(\d+)\s*[Kk]/i, multiplier: 1024 },
    // "max sequence length: 8192" (embedding models)
    { re: /max(?:imum)?\s+sequence\s+length:\s*(\d+)/i, multiplier: 1 },
    // "maximum context length is 8192"
    { re: /maximum\s+context\s+length\s+is\s+(\d+)/i, multiplier: 1 },
    // Less explicit: "1M-token context" / "1M context"
    { re: /(\d+)\s*M\s*(?:token\s+)?context/i, multiplier: 1024 * 1024 },
    { re: /(\d+)\s*M-token\s+context/i, multiplier: 1024 * 1024 },
    // "512K token context"
    { re: /(\d+)\s*K\s*(?:token\s+)?context/i, multiplier: 1024 },
    { re: /(\d+)\s*K-token\s+context/i, multiplier: 1024 },
  ];

  for (const { re, multiplier } of patterns) {
    const match = text.match(re);
    if (match) {
      const raw = match[1].replace(/,/g, "");
      const num = parseInt(raw, 10);
      if (!isNaN(num) && num > 0 && isFinite(num)) {
        const result = num * multiplier;
        // Ignore results that are implausibly small (< 1024) —
        // likely false positives from benchmark names or table rows
        if (result >= 1024) {
          return result;
        }
      }
    }
  }

  return undefined;
}

// ─────────────────────────────────────────────────────────────
// Metadata extraction from OpenAPI spec
// ─────────────────────────────────────────────────────────────

const STANDARD_OPENAI_PARAMS = new Set([
  "model", "messages", "temperature", "top_p", "max_tokens",
  "max_completion_tokens", "seed", "stream", "stop", "n",
  "presence_penalty", "frequency_penalty", "logit_bias", "user",
  "top_k", "repetition_penalty", "response_format", "tools", "tool_choice", "reasoning_effort",
]);

const MIN_REASONABLE_MAX_OUTPUT = 256;

/**
 * Extract all metadata from an OpenAPI spec object (output of extractOpenApiSpec).
 */
function parseMetadataFromSpec(meta: ModelMetadata, spec: any): void {
  const schemas = spec?.components?.schemas;
  if (!schemas) return;

  // Find the chat request schema — look for one with "messages" + "model" props
  let chatReqProps: Record<string, any> | null = null;
  for (const schema of Object.values(schemas) as any[]) {
    const props = schema?.properties;
    if (!props) continue;
    const keys = Object.keys(props);
    if (keys.includes("model") && keys.includes("messages") &&
        (keys.includes("max_tokens") || keys.includes("max_completion_tokens"))) {
      chatReqProps = props;
      break;
    }
  }
  if (!chatReqProps) return;

  // ── max output tokens ──
  const mtProp = chatReqProps.max_tokens ?? chatReqProps.max_completion_tokens;
  if (mtProp) {
    // Only `maximum` is a published ceiling. `default` is the playground's
    // prefill (usually 1024) and must never be recorded as a cap, or a model
    // with a 128K output budget would be written down as 1024 tokens.
    const limit: number =
      mtProp.maximum ??
      (mtProp.anyOf as any[])?.find((s: any) => s.maximum != null)?.maximum;
    if (limit != null && isFinite(limit) && limit >= MIN_REASONABLE_MAX_OUTPUT) {
      meta.maxOutputTokens = limit;
    } else if (verbose) {
      console.log("  ⚠ no max_tokens.maximum published; using fallback limits");
    }
  }

  // ── recommended sampling params ──
  if (chatReqProps.temperature?.default != null) meta.recommendedTemperature = chatReqProps.temperature.default;
  if (chatReqProps.top_p?.default != null) meta.recommendedTopP = chatReqProps.top_p.default;

  // ── tool calling ──
  if (chatReqProps.tools) meta.supportsToolCalling = true;
  if (chatReqProps.tool_choice) meta.supportsToolCalling = true;

  // ── structured output ──
  if (chatReqProps.response_format) meta.supportsStructuredOutput = true;

  // ── vision support from schema names (VLM content types) ──
  // NVIDIA names the image part inconsistently across cards: ContentPartImage
  // on most, ImageContentPart on DeepSeek V4.1-Flash.
  if (Object.keys(schemas).some(n => /ContentPart(?:Image|Video)|(?:Image|Video)ContentPart/i.test(n)) ||
      /"image_url"\s*:/.test(JSON.stringify(schemas))) {
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // ── reasoning support ──
  const hasReasoningContent = Object.values(schemas).some((schema: any) => schema?.properties?.reasoning_content);
  const ctkw = chatReqProps.chat_template_kwargs;
  const ctkwDesc = (ctkw?.description ?? "").toLowerCase();
  const hasThinkingDesc = /\b(?:thinking|reasoning)\b/.test(ctkwDesc);

  if (hasReasoningContent || hasThinkingDesc) {
    meta.supportsReasoning = true;
  }

  // ── reasoning/thinking budget ──
  const budgetProp = chatReqProps.thinking_budget ?? chatReqProps.reasoning_budget;
  if (budgetProp) {
    meta.reasoningBudget = budgetProp.maximum ?? budgetProp.default;
  }

  // ── chat_template_kwargs → exampleRequestExtra ──
  if (ctkw?.default && typeof ctkw.default === "object") {
    meta.exampleRequestExtra = {
      chat_template_kwargs: ctkw.default,
      ...(meta.exampleRequestExtra ?? {}),
    };
  }

  // ── reasoning_effort enum → reasoningEffortValues ──
  const reProp = chatReqProps.reasoning_effort;
  if (reProp?.enum && Array.isArray(reProp.enum) && reProp.enum.length > 0) {
    meta.reasoningEffortValues = reProp.enum.map((v: any) => String(v));
    if (reProp.default != null) {
      meta.reasoningEffortDefault = String(reProp.default);
    }
  }

  // ── Extract example request extras from x-nvai-meta ──
  // Scan ALL examples and pick the one with the most non-standard params.
  // The first example is often basic; later examples may have thinking/chat_template_kwargs.
  try {
    const pathKey = Object.keys(spec.paths || {})[0];
    const path = spec.paths?.[pathKey];
    const examples = path?.post?.["x-nvai-meta"]?.examples;
    if (examples?.length) {
      let bestExtras: Record<string, any> | null = null;
      let bestScore = 0;

      for (const ex of examples) {
        if (!ex.requestJson) continue;
        try {
          const parsed = JSON.parse(ex.requestJson);
          const extras: Record<string, any> = {};
          for (const [k, v] of Object.entries(parsed)) {
            // Skip standard OpenAI params and budget params
            // (budget is handled by dedicated reasoningBudget metadata field)
            if (!STANDARD_OPENAI_PARAMS.has(k) &&
                !["thinking_budget", "reasoning_budget"].includes(k)) {
              extras[k] = v;
            }
          }
          const count = Object.keys(extras).length;
          // Score: prefer examples with chat_template_kwargs or thinking-related params
          const hasThinking = Object.keys(extras).some(k =>
            /chat_template_kwargs|thinking|reasoning_budget/i.test(k)
          );
          const score = count + (hasThinking ? 10 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestExtras = extras;
          }
        } catch {}
      }

      if (bestExtras && Object.keys(bestExtras).length > 0) {
        meta.exampleRequestExtra = {
          ...bestExtras,
          ...(meta.exampleRequestExtra ?? {}),
        };
      }
    }
  } catch {
    // Example JSON parsing is best-effort
  }

  // ── tool calling from broader schema scan ──
  for (const schema of Object.values(schemas) as any[]) {
    const props = schema?.properties;
    if (!props) continue;
    if (props.tools) meta.supportsToolCalling = true;
    if (props.response_format) meta.supportsStructuredOutput = true;
  }
}

// ─────────────────────────────────────────────────────────────
// Model-ID-based heuristics (unchanged fallbacks)
// ─────────────────────────────────────────────────────────────

// Exact pi thinking-level map for a model that accepts a fixed effort ladder:
// a level is offered only when the endpoint accepts that effort verbatim, so
// unsupported pi levels are hidden rather than aliased onto a neighbour.
function buildExactThinkingLevelMap(
  values: string[],
): Record<string, string | null> {
  const accepted = new Set(values.map((value) => value.toLowerCase()));
  const map: Record<string, string | null> = {};
  for (const level of ["off", "minimal", "low", "medium", "high", "xhigh", "max"]) {
    const providerValue = level === "off" ? "none" : level;
    map[level] = accepted.has(providerValue) ? providerValue : null;
  }
  return map;
}

function detectThinkingFormat(modelId: string, _text?: string): string | undefined {
  if (modelId === "minimaxai/minimax-m3.1-flash") return "reasoning-effort";
  if (modelId === "mistralai/mistral-large-4-1t-a52b") return "reasoning-effort";
  if (modelId === "nvidia/nemotron-3.5-bolt-e4b") return "qwen-chat-template";
  if (modelId === "stepfun-ai/step-5-preview") return "reasoning-effort";
  if (modelId === "nvidia/nemotron-3.5-super-vl-120b-a12b") return "nemotron-3-super-effort";
  if (/^meta\/muse-glimmer/.test(modelId)) return "reasoning-effort";
  // Both the dash-suffixed releases and the dotted V4.1+ line accept thinking
  // controls through chat_template_kwargs (V4.1 probe-verified 2026-09-25).
  if (/^deepseek-ai\/deepseek-v4/.test(modelId)) return "deepseek-v4";
  if (/^moonshotai\/kimi-k3/.test(modelId)) return "kimi";
  if (/^openai\/gpt-oss/.test(modelId)) return "reasoning-effort";
  if (/^poolside\/laguna-xs-2\.1$/.test(modelId)) return "qwen-chat-template";

  // GLM 5.3+ exposes top-level reasoning_effort (low/high/max) and keeps
  // thinking permanently on, so pi must offer the ladder without an off level.
  // Version-aware: GLM 5.4/5.5 will match without a code change.
  if (/^z-ai\/glm-5\.[3-9]/.test(modelId)) return "reasoning-effort";

  if (/^nvidia\/nemotron-3-super-120b-a12b/.test(modelId)) return "nemotron-3-super-effort";
  if (/^nvidia\/nemotron-3-ultra-550b/.test(modelId)) return "nemotron-3-super-effort";
  if (/^nvidia\/nemotron-3\.5-lightning/.test(modelId)) return "nemotron-3-super-effort";

  if (/^stepfun-ai\//.test(modelId)) return "reasoning-effort";

  if (/^google\/gemma-4/.test(modelId)) return "qwen-chat-template";
  if (/^nvidia\/nemotron-3-nano/.test(modelId)) return "qwen-chat-template";

  return undefined;
}

function detectToolCalling(_html: string, modelId: string): boolean {
  if (/^meta\/muse-glimmer/i.test(modelId)) return true;
  if (/^moonshotai\/kimi-k3/i.test(modelId)) return true;
  if (/^z-ai\/glm-5\.[3-9]/i.test(modelId)) return true;
  if (/llama-3\.[1-9]/i.test(modelId)) return true;
  if (/mistral(?!-7b)/i.test(modelId)) return true;
  if (/gemma-4/i.test(modelId)) return true;
  if (/deepseek-v4/i.test(modelId)) return true;
  if (/nemotron-(ultra|super)/i.test(modelId)) return true;
  if (/nemotron-3\.5-lightning/i.test(modelId)) return true;
  return false;
}

function detectToolCallFormat(modelId: string): ToolCallFormat | undefined {
  if (/starcoder|fim/i.test(modelId)) return undefined;
  if (/mistral/i.test(modelId)) return "mistral";
  if (/llama/i.test(modelId)) return "llama";
  if (/muse-glimmer|glm|deepseek|gemma|minimax|kimi/i.test(modelId)) return "openai";
  if (/nemotron-3\.5-lightning/i.test(modelId)) return "openai";
  return undefined;
}

function detectStructuredOutput(modelId: string, cardText?: string): boolean {
  // Model cards state it in a Capabilities list ("**Structured Output:** Supported"),
  // which is stronger evidence than the ID heuristics below.
  if (cardText && /structured\s+output[^.\n]{0,20}supported/i.test(cardText)) return true;
  if (/response_format/i.test(modelId)) return true;
  if (/llama-3\.[1-9]/i.test(modelId)) return true;
  if (/mistral/i.test(modelId)) return true;
  return false;
}

function detectReasoningSupport(text: string): boolean {
  if (/reasoning\s+model/i.test(text)) return true;
  if (/thinking\s+mode/i.test(text)) return true;
  if (/reasoning_content/i.test(text)) return true;
  if (/chat_template_kwargs/i.test(text)) return true;
  if (/\bthink(?:ing)?\s*(?:mode|trace|step)/i.test(text)) return true;
  if (/reasoning_effort/i.test(text)) return true;
  return false;
}

function detectModelCategory(modelId: string, supportsReasoning: boolean): ModelCategory {
  const id = modelId.toLowerCase();
  if (/embed|rerank|retriev/i.test(id)) return "embedding";
  if (/guard|safety|jailbreak|content.safety|pii/i.test(id)) return "guard";
  if (/stable.diffusion|flux\.|dalle|imagen|vista|nv-clip|\bvl\b/i.test(id)) return "vision";
  if (/coder|deepseek-coder/i.test(id)) return "code";
  if (supportsReasoning) return "reasoning";
  return "chat";
}

// ─────────────────────────────────────────────────────────────
// Build-page slug resolution
// ─────────────────────────────────────────────────────────────

// NVIDIA's build-page slugs do not always match the API model ID: version dots
// are written as dashes (z-ai/glm-5.3 → z-ai/glm-5-3). Generate the candidates
// in preference order so dotted and future x.y IDs resolve without a per-model
// special case.
export function buildSlugCandidates(modelId: string): string[] {
  const dashed = modelId.replace(/\./g, "-");
  if (modelId === "moonshotai/kimi-k3.1-pro") return [modelId.replace(".", "_"), modelId, dashed];
  return Array.from(new Set([modelId, dashed]));
}

// build.nvidia.com serves a 200 SPA shell for unknown slugs, so HTTP status
// alone proves nothing. The markdown twin ("<slug>.md") returns a real 404 for
// unknown slugs and real markdown for known ones, which makes it the reliable
// existence check. Returns the first slug whose .md page exists.
async function resolveBuildSlug(modelId: string): Promise<{ slug: string; markdown: string } | undefined> {
  for (const slug of buildSlugCandidates(modelId)) {
    try {
      const res = await fetchWithRetry(
        `${BUILD_BASE_URL}/${slug}.md`,
        { signal: AbortSignal.timeout(15000) },
        1,
        800,
      );
      if (!res.ok) continue;
      const markdown = await res.text();
      if (markdown.trim() === "Not Found" || markdown.trim().length < 100) continue;
      return { slug, markdown };
    } catch {
      // Try the next candidate.
    }
  }
  return undefined;
}

// ─────────────────────────────────────────────────────────────
// Per-model data fetching
// ─────────────────────────────────────────────────────────────

async function fetchModelData(modelId: string, owned_by: string): Promise<ModelMetadata> {
  const meta: ModelMetadata = {
    id: modelId,
    owned_by,
    inputModalities: ["text"],
    modelCategory: "chat",
  };

  // ── 1. Resolve the build-page slug, then fetch its modelcard for spec data ──
  const resolved = await resolveBuildSlug(modelId);
  try {
    const cardSlug = resolved?.slug ?? modelId;
    const cardUrl = `${BUILD_BASE_URL}/${cardSlug}/modelcard`;
    const res = await fetchWithRetry(cardUrl, { signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const html = await res.text();
      const spec = extractOpenApiSpec(html);
      if (spec) {
        parseMetadataFromSpec(meta, spec);
        if (verbose) console.log(`  ✓ extracted spec for ${modelId}`);
      } else if (verbose) {
        console.log(`  ⚠ no OpenAPI spec found in modelcard for ${modelId}`);
      }

      // Fallback: detect reasoning support from raw page text
      if (!meta.supportsReasoning && detectReasoningSupport(html)) {
        meta.supportsReasoning = true;
      }

      // Fallback: extract context window from page text
      if (!meta.contextWindow) {
        const textCtx = extractContextFromPageText(html);
        if (textCtx != null) {
          meta.contextWindow = textCtx;
          if (verbose) console.log(`  ✓ context from page text: ${textCtx}`);
        }
      }
    }
  } catch {
    // Modelcard fetch failed — try the API reference below.
  }

  // The markdown card often states values the HTML page renders client-side
  // (context window, reasoning controls, tool calling).
  if (resolved?.markdown) {
    if (!meta.contextWindow) {
      const mdContext = extractContextFromPageText(resolved.markdown);
      if (mdContext != null) {
        meta.contextWindow = mdContext;
        if (verbose) console.log(`  ✓ context from markdown card: ${mdContext}`);
      }
    }
    if (!meta.supportsReasoning && detectReasoningSupport(resolved.markdown)) {
      meta.supportsReasoning = true;
    }
    if (!meta.supportsToolCalling && /Function Calling:\*\*\s*Supported/i.test(resolved.markdown)) {
      meta.supportsToolCalling = true;
    }
  }

  // New model pages can appear in NVIDIA's ReadMe-powered API reference before
  // build.nvidia.com exposes a /modelcard payload. Its endpoint page embeds the
  // complete OpenAPI schema, so use it as a generated-metadata fallback.
  // Kept first: where both hosts publish a spec they agree on limits, and the
  // ReadMe enum is the one existing ladders were recorded from.
  if (!meta.contextWindow || meta.maxOutputTokens == null) {
    const docsSlug = (resolved?.slug ?? modelId).replace(/\//g, "-");
    try {
      const inferUrl = `${DOCS_REFERENCE_BASE_URL}/${docsSlug}-infer`;
      const inferResponse = await fetchWithRetry(inferUrl, { signal: AbortSignal.timeout(20000) });
      if (inferResponse.ok) {
        const inferHtml = await inferResponse.text();
        const docsSpec = extractDocsOpenApiSpec(inferHtml);
        if (docsSpec) {
          parseMetadataFromSpec(meta, docsSpec);
          if (verbose) console.log(`  ✓ extracted docs spec for ${modelId}`);
        } else if (verbose) {
          console.log(`  ⚠ no OpenAPI spec found in API reference for ${modelId}`);
        }
      }
    } catch {
      // API reference fetch is best-effort; family fallbacks remain available.
    }

    // The renewed build-page reference is the fallback for models the ReadMe
    // site dropped (November 2026). Several of its pages still ship no spec
    // (deepseek-v4.1-flash, nemotron-3-super, gpt-oss-20b) or a template blurb
    // from another model, so it only runs once the ReadMe attempt came up short.
    if (!meta.contextWindow || meta.maxOutputTokens == null) {
      try {
        const apiRefUrl = `${BUILD_BASE_URL}/${resolved?.slug ?? modelId}/apireference`;
        const apiRefResponse = await fetchWithRetry(apiRefUrl, { signal: AbortSignal.timeout(20000) });
        if (apiRefResponse.ok) {
          const apiRefHtml = await apiRefResponse.text();
          const apiRefSpec = extractOpenApiSpec(apiRefHtml);
          if (apiRefSpec) {
            parseMetadataFromSpec(meta, apiRefSpec);
            if (verbose) console.log(`  ✓ extracted build API reference spec for ${modelId}`);
          } else if (verbose) {
            console.log(`  ⚠ no OpenAPI spec found in build API reference for ${modelId}`);
          }
          if (!meta.contextWindow) {
            const apiRefContext = extractContextFromPageText(apiRefHtml);
            if (apiRefContext != null) {
              meta.contextWindow = apiRefContext;
              if (verbose) console.log(`  ✓ context from build API reference: ${apiRefContext}`);
            }
          }
        }
      } catch {
        // Build-page reference fetch is best-effort.
      }
    }

    if (!meta.contextWindow) {
      try {
        const referenceUrl = `${DOCS_REFERENCE_BASE_URL}/${docsSlug}`;
        const referenceResponse = await fetchWithRetry(referenceUrl, { signal: AbortSignal.timeout(20000) });
        if (referenceResponse.ok) {
          const referenceHtml = await referenceResponse.text();
          const docsContext = extractContextFromPageText(referenceHtml);
          if (docsContext != null) {
            meta.contextWindow = docsContext;
            if (verbose) console.log(`  ✓ context from API reference: ${docsContext}`);
          }
        }
      } catch {
        // Context extraction is best-effort; yardstick fallbacks run below.
      }
    }
  }

  // Inkling's hosted model card describes text/image/audio input, while its
  // OpenAPI schema currently exposes only the text request shape.
  if (/^thinkingmachines\/inkling$/.test(modelId) && !meta.supportsVision) {
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // Pi's built-in NVIDIA catalog identifies the Llama 3.2 vision endpoints as
  // text/image models even when their hosted OpenAPI schema is text-only.
  if (/^meta\/llama-3\.2-(?:11b|90b)-vision-instruct$/.test(modelId)) {
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // GLM 5.3+ publishes its effort ladder and chat-template flags in the model
  // description rather than the request schema, and the schema carries no
  // chat_template_kwargs default, so set both explicitly.
  if (/^z-ai\/glm-5\.[3-9]/.test(modelId)) {
    if (!meta.reasoningEffortValues?.length) {
      meta.reasoningEffortValues = ["low", "high", "max"];
    }
    // Hosted GLM accepts exactly three efforts and cannot disable thinking.
    // Emit the verbatim ladder so pi offers low/high/max instead of aliasing
    // minimal/medium/xhigh onto the nearest supported value. Scoped to GLM:
    // other sparse families (gpt-oss) intentionally alias minimal -> low.
    if (!meta.thinkingLevelMap) {
      meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
    }
    const kwargs = meta.exampleRequestExtra?.chat_template_kwargs as Record<string, unknown> | undefined;
    if (!kwargs?.clear_thinking) {
      meta.exampleRequestExtra = {
        ...(meta.exampleRequestExtra ?? {}),
        chat_template_kwargs: { ...(kwargs ?? {}), clear_thinking: true },
      };
    }
  }

  // Models whose build card is missing or omits modalities, but whose upstream
  // config documents image input. GLM-5.3 itself is text-only per its card.
  if (/^z-ai\/glm-5\.3-flash$/.test(modelId)) {
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // The MiniMax family card documents five effort levels, although the hosted
  // request schema omits the field. Top-level low/medium/high/xhigh/max were
  // accepted on 2026-10-25. Do not translate xhigh to max or invent an off mode.
  if (modelId === "minimaxai/minimax-m3.1-flash") {
    meta.reasoningEffortValues = ["low", "medium", "high", "xhigh", "max"];
    meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // StepFun's official guide and template document low/medium/high. Hosted
  // admission was checked 2026-11-03; no off or extended effort is advertised.
  if (modelId === "stepfun-ai/step-5-preview") {
    meta.reasoningEffortValues = ["low", "medium", "high"];
    meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
  }

  // Mistral Large 4 documents low/medium/high with high as the default. The
  // hosted schema advertises only none/high, so probes are the authority:
  // low/medium/high returned HTTP 200 with separate reasoning_content on
  // 2026-10-30, while none and max returned HTTP 400. No off mode exists.
  if (modelId === "mistralai/mistral-large-4-1t-a52b") {
    meta.reasoningEffortValues = ["low", "medium", "high"];
    meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // NVIDIA documents a 65,536-token max_tokens ceiling, and the ladder is
  // low/medium/high/max. The renewed build pages (apireference and modelcard,
  // both regenerated 2026-11-18) advertise only low/high/max, but the hosted
  // endpoint accepts medium: a streaming request with reasoning_effort=medium
  // returned HTTP 200 with separate reasoning_content on 2026-11-22 (254 s).
  // Page enums under-report here the way Mistral Large 4's page advertises
  // none/high, so keep a live probe as the authority. Pi supports text and
  // image input.
  if (modelId === "moonshotai/kimi-k3.1-pro") {
    const limits = FALLBACK_LIMITS_MAP[modelId];
    meta.contextWindow = limits.contextWindow;
    meta.maxOutputTokens = limits.maxOutputTokens;
    meta.thinkingFormat = "reasoning-effort";
    meta.reasoningEffortValues = ["low", "medium", "high", "max"];
    meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
  }

  // The hosted API also accepts minimal. It accepts none but still emits
  // reasoning, so the Pi picker has no off mode.
  if (/^thinkingmachines\/inkling-2-(?:small|mini)$/.test(modelId)) {
    meta.thinkingFormat = "reasoning-effort";
    meta.reasoningEffortValues = ["minimal", "low", "medium", "high", "xhigh", "max"];
    meta.thinkingLevelMap = buildExactThinkingLevelMap(meta.reasoningEffortValues);
    meta.supportsVision = true;
    meta.inputModalities = ["text", "image"];
    meta.supportsToolCalling = true;
    meta.toolCallFormat = "openai";
  }

  // ── 2. Apply model-ID-based heuristics for fields still missing ──
  // Preserve explicit context choices: hosted build specifications, except
  // MiniMax's user-selected 1M trial documented alongside its source override.
  if (["nvidia/nemotron-3.5-super-vl-120b-a12b", "stepfun-ai/step-5-preview",
    "minimaxai/minimax-m3.1-flash", "nvidia/nemotron-3.5-bolt-e4b",
    "mistralai/mistral-large-4-1t-a52b", "thinkingmachines/inkling-2-mini"].includes(modelId)) {
    meta.contextWindow = FALLBACK_LIMITS_MAP[modelId].contextWindow;
  }
  if (!meta.thinkingFormat) {
    meta.thinkingFormat = detectThinkingFormat(modelId);
  }
  if (meta.thinkingFormat) meta.supportsReasoning = true;

  if (!meta.supportsToolCalling) {
    // Use a minimal check — empty string is fine for model-ID-based detection
    meta.supportsToolCalling = detectToolCalling("", modelId);
  }
  if (meta.supportsToolCalling && !meta.toolCallFormat) {
    meta.toolCallFormat = detectToolCallFormat(modelId);
  }

  if (meta.supportsStructuredOutput == null) {
    meta.supportsStructuredOutput = detectStructuredOutput(modelId, resolved?.markdown);
  }

  // ── 3. Apply yardstick / manual fallbacks for numeric limits ──
  const familyFallback = getYardstickFallback(modelId);
  const manualFallback = FALLBACK_LIMITS_MAP[modelId];

  if (!meta.contextWindow) {
    meta.contextWindow = manualFallback?.contextWindow ?? familyFallback.contextWindow;
  }
  if (meta.maxOutputTokens == null) {
    const fb = manualFallback?.maxOutputTokens ?? familyFallback.maxOutputTokens;
    if (fb != null) meta.maxOutputTokens = fb;
  }

  // A published maximum that spans the whole context window describes the
  // parameter bound, not an output budget; documented overrides win over it.
  const maxOutputOverride = MAX_OUTPUT_TOKEN_OVERRIDES[modelId];
  if (maxOutputOverride != null) meta.maxOutputTokens = maxOutputOverride;

  // ── 4. Model category ──
  if (meta.modelCategory === "chat") {
    const idCat = detectModelCategory(modelId, !!meta.supportsReasoning);
    if (idCat !== "chat") meta.modelCategory = idCat;
  }

  // ── 5. Set explicit false for fields that were explicitly false before ──
  if (meta.supportsReasoning == null) meta.supportsReasoning = false;
  if (meta.supportsVision == null) meta.supportsVision = false;

  // ── 6. Vision: ensure inputModalities reflects supportsVision ──
  if (meta.supportsVision && meta.inputModalities.length === 1 && meta.inputModalities[0] === "text") {
    meta.inputModalities = ["text", "image"];
  }

  if (verbose) {
    console.log(
      `  ✓ ${modelId}: ctx=${meta.contextWindow ?? "?"} maxOut=${meta.maxOutputTokens ?? "?"} ` +
      `tools=${meta.supportsToolCalling} vision=${meta.supportsVision} ` +
      `reason=${meta.supportsReasoning} ` +
      `format=${meta.thinkingFormat ?? "none"} cat=${meta.modelCategory}`
    );
  }

  return meta;
}

// ─────────────────────────────────────────────────────────────
// Batch processing (unchanged structure)
// ─────────────────────────────────────────────────────────────

async function main() {
  try {
    if (pruneRetired) {
      if (singleModel || updateMode) throw new Error("--prune-retired cannot be combined with --model or --update.");
      const entries = JSON.parse(fs.readFileSync(outputFile, "utf8")) as ModelMetadata[];
      if (!Array.isArray(entries)) throw new Error("Expected metadata array.");
      const kept = entries.filter(entry => !RETIRED_MODEL_IDS.has(entry.id));
      fs.writeFileSync(outputFile, JSON.stringify(kept, null, 2) + "\n");
      console.log(`Pruned ${entries.length - kept.length} explicitly retired entries from ${outputFile}.`);
      return;
    }

    // Pruning reads and rewrites the local metadata file only. Every remaining
    // path calls the hosted API, so the credential check belongs after it.
    if (!NVIDIA_API_KEY) {
      console.error("Error: NVIDIA_NIM_API_KEY or NVIDIA_API_KEY is required.");
      process.exit(1);
    }

    let models: { id: string; owned_by: string }[];

    if (singleModel) {
      if (singleModel === NIM_DECIDER_MODEL.id) {
        throw new Error(`${singleModel} is registered separately as an NVIDIA NIM classifier.`);
      }
      if (RETIRED_MODEL_IDS.has(singleModel)) {
        console.error(
          `Refusing to regenerate retired/ghost model '${singleModel}'. ` +
          `Remove it from RETIRED_MODEL_IDS if NVIDIA re-enables it.`,
        );
        process.exit(1);
      }
      console.log(`${updateMode ? "Updating" : "Testing"} single model: ${singleModel}`);
      const org = singleModel.split("/")[0];
      models = [{ id: singleModel, owned_by: org }];

      const meta = await fetchModelData(singleModel, org);

      const debug = {
        contextWindow: meta.contextWindow,
        maxOutputTokens: meta.maxOutputTokens,
        inputModalities: meta.inputModalities,
        supportsToolCalling: meta.supportsToolCalling,
        toolCallFormat: meta.toolCallFormat,
        supportsStructuredOutput: meta.supportsStructuredOutput,
        supportsReasoning: meta.supportsReasoning,
        thinkingFormat: meta.thinkingFormat,
        modelCategory: meta.modelCategory,
        recommendedTemperature: meta.recommendedTemperature,
        recommendedTopP: meta.recommendedTopP,
        reasoningBudget: meta.reasoningBudget,
        reasoningEffortValues: meta.reasoningEffortValues,
        exampleRequestExtra: meta.exampleRequestExtra,
      };

      const outPath = outputFile;
      stripUnusedFields([meta]);

      if (updateMode) {
        if (!fs.existsSync(outPath)) {
          throw new Error(`Cannot update missing metadata file: ${outPath}`);
        }
        const parsed = JSON.parse(fs.readFileSync(outPath, "utf8"));
        if (!Array.isArray(parsed)) {
          throw new Error(`Cannot update non-array metadata file: ${outPath}`);
        }
        const existing = parsed as ModelMetadata[];
        const updated = existing.filter(entry => entry.id !== meta.id);
        updated.push(meta);
        updated.sort((a, b) => a.id.localeCompare(b.id));
        fs.writeFileSync(outPath, JSON.stringify(updated, null, 2) + "\n");
        console.log(`\nUpdated ${meta.id} in: ${outPath}`);
      } else {
        fs.writeFileSync(outPath, JSON.stringify([meta], null, 2) + "\n");
        console.log(`\nWritten to: ${outPath}`);
      }
      console.log(`  contextWindow:           ${debug.contextWindow ?? "?"}`);
      console.log(`  maxOutputTokens:         ${debug.maxOutputTokens ?? "?"}`);
      console.log(`  inputModalities:         ${debug.inputModalities?.join(", ") ?? "?"}`);
      console.log(`  supportsToolCalling:     ${debug.supportsToolCalling ?? "?"}`);
      console.log(`  toolCallFormat:          ${debug.toolCallFormat ?? "none"}`);
      console.log(`  supportsStructuredOut:   ${debug.supportsStructuredOutput ?? "?"}`);
      console.log(`  supportsReasoning:       ${debug.supportsReasoning}`);
      console.log(`  thinkingFormat:          ${debug.thinkingFormat ?? "none"}`);
      console.log(`  modelCategory:           ${debug.modelCategory}`);
      console.log(`  recommendedTemperature:  ${debug.recommendedTemperature ?? "?"}`);
      console.log(`  recommendedTopP:         ${debug.recommendedTopP ?? "?"}`);
      console.log(`  reasoningBudget:         ${debug.reasoningBudget ?? "?"}`);
      console.log(`  reasoningEffort:         ${debug.reasoningEffortValues?.join(", ") ?? "?"}`);
      console.log(`  exampleRequestExtra:     ${debug.exampleRequestExtra ? JSON.stringify(debug.exampleRequestExtra) : "?"}`);
      return;
    }

    const rawModels = await fetchModelIds(NVIDIA_API_KEY!);
    const modelMap = new Map<string, { id: string; owned_by: string }>();
    for (const m of rawModels) modelMap.set(m.id, m);
    modelMap.delete(NIM_DECIDER_MODEL.id);

    // Retired and ghost IDs still appear in the catalog (and their /modelcard
    // pages keep answering 200), so a full refresh would silently resurrect
    // them. test/refactor-checks.ts asserts the same exclusions.
    const skipped = Array.from(modelMap.keys()).filter((id) => RETIRED_MODEL_IDS.has(id));
    for (const id of skipped) modelMap.delete(id);
    if (skipped.length > 0) {
      console.log(`Skipping ${skipped.length} retired/ghost model(s): ${skipped.join(", ")}`);
    }

    const allModels = Array.from(modelMap.values());

    console.log(`Fetching ${allModels.length} models (batchSize=${BATCH_SIZE}, delay=${DELAY_MS}ms)...`);

    const results: ModelMetadata[] = [];
    for (let i = 0; i < allModels.length; i += BATCH_SIZE) {
      const batch = allModels.slice(i, i + BATCH_SIZE);
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(allModels.length / BATCH_SIZE);
      console.log(
        `Processing batch ${batchNum}/${totalBatches} (${i + 1}-${Math.min(i + BATCH_SIZE, allModels.length)} of ${allModels.length})...`
      );

      try {
        const batchResults = await Promise.all(
          batch.map(m => fetchModelData(m.id, m.owned_by))
        );
        results.push(...batchResults);

        if (i + BATCH_SIZE < allModels.length) {
          await new Promise(resolve => setTimeout(resolve, DELAY_MS));
        }
      } catch (error) {
        console.error(`\nBatch ${batchNum} failed:`, error);
        throw error;
      }
    }

    stripUnusedFields(results);
    fs.writeFileSync(outputFile, JSON.stringify(results, null, 2));
    console.log(`\nWritten ${results.length} models to: ${outputFile}`);

    const summary = {
      total: results.length,
      withContext: results.filter(r => r.contextWindow).length,
      withToolCalling: results.filter(r => r.supportsToolCalling).length,
      withStructuredOut: results.filter(r => r.supportsStructuredOutput).length,
      withReasoning: results.filter(r => r.supportsReasoning).length,
      withVision: results.filter(r => r.supportsVision).length,
      withThinking: results.filter(r => r.thinkingFormat).length,
      withReasoningBudget: results.filter(r => r.reasoningBudget != null).length,
      withReasoningEffortValues: results.filter(r => r.reasoningEffortValues?.length).length,
    };

    console.log("\n=== Summary ===");
    console.log(`Total models:            ${summary.total}`);
    console.log(`With context window:     ${summary.withContext}`);
    console.log(`With tool calling:       ${summary.withToolCalling}`);
    console.log(`With structured output:  ${summary.withStructuredOut}`);
    console.log(`With reasoning:          ${summary.withReasoning}`);
    console.log(`With vision:             ${summary.withVision}`);
    console.log(`With thinking format:    ${summary.withThinking}`);
    console.log(`With reasoning budget:    ${summary.withReasoningBudget}`);

    console.log("\nCategory distribution:");
    const categories = results.reduce((acc, r) => {
      acc[r.modelCategory] = (acc[r.modelCategory] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    Object.entries(categories)
      .sort((a, b) => b[1] - a[1])
      .forEach(([cat, count]) => console.log(`  ${cat}: ${count}`));

    console.log("\nThinking format distribution:");
    const formats = results.reduce((acc, r) => {
      if (r.thinkingFormat) acc[r.thinkingFormat] = (acc[r.thinkingFormat] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    Object.entries(formats).forEach(([f, count]) => console.log(`  ${f}: ${count} models`));

    const missingCtx = results.filter(r => !r.contextWindow).map(r => r.id);
    if (missingCtx.length > 0) {
      console.log(`\nMissing context window (${missingCtx.length} models):`);
      missingCtx.forEach(id => console.log(`  - ${id}`));
    }

  } catch (error) {
    console.error("Fatal error:", error);
    process.exit(1);
  }
}

main();
