import assert from "node:assert/strict";
import { handleAfterProviderResponse, handleBeforeProviderRequest } from "../index";
import {
  buildReasoningEffortThinkingLevelMap,
  classifyThinkingFormat,
  mapThinkingFormatToCompat,
  STATIC_MODELS,
  STATIC_MODEL_MAP,
} from "../models/registry";
import { applyFamilyCompat } from "../config/model-families";
import type { NimModelConfig } from "../models/types";
import {
  DEEPSEEK_V41_FLASH_REASONING_CAPABILITY,
  GLM_53_REASONING_CAPABILITY,
  KIMI_K3_REASONING_CAPABILITY,
  LAGUNA_XS_21_REASONING_CAPABILITY,
  MISTRAL_LARGE_4_REASONING_CAPABILITY,
  MUSE_GLIMMER_30B_REASONING_CAPABILITY,
  getReasoningCapability,
} from "../models/capabilities";

function baseModel(id: string): NimModelConfig {
  return {
    id,
    name: id,
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 4096,
    compat: {},
  };
}

// 1) Regression: reasoning-effort must only enable supported compat.
assert.deepEqual(mapThinkingFormatToCompat("reasoning-effort"), {
  supportsReasoningEffort: true,
});
assert.deepEqual(
  buildReasoningEffortThinkingLevelMap(["none", "minimal", "low", "medium", "high", "max"]),
  {
    off: "none",
    minimal: "minimal",
    low: "low",
    medium: "medium",
    high: "high",
    xhigh: "max",
    max: "max",
  },
);

// Native xhigh must survive fallback derivation, with or without max.
for (const values of [
  ["low", "medium", "high", "xhigh", "max"],
  ["low", "medium", "high", "xhigh"],
]) {
  assert.deepEqual(buildReasoningEffortThinkingLevelMap(values), {
    off: null, minimal: "low", low: "low", medium: "medium", high: "high",
    xhigh: "xhigh", max: values.includes("max") ? "max" : null,
  });
}
assert.deepEqual(buildReasoningEffortThinkingLevelMap(["xhigh"]), {
  off: null, minimal: "xhigh", low: "xhigh", medium: "xhigh", high: "xhigh",
  xhigh: "xhigh", max: null,
});

// 2) Families and metadata that add thinking should surface reasoning=true.
const deepseek = applyFamilyCompat([baseModel("deepseek-ai/deepseek-v4-test")])[0];
assert.equal(deepseek.reasoning, true);

// GLM 5.3 carries no dedicated family: its reasoning flag, effort ladder and
// clear_thinking kwarg all come from models/metadata.json, so verify that the
// default catch-all preserves metadata-driven fields.
const glmMetadataModel = STATIC_MODEL_MAP.get("z-ai/glm-5.3-flash")!;
const glmApplied = applyFamilyCompat([glmMetadataModel])[0];
assert.equal(glmApplied.reasoning, true);
assert.equal(glmApplied.compat?.supportsReasoningEffort, true);
assert.equal(glmApplied.thinkingLevelMap?.off, null);

// NIM must not inherit unsupported OpenAI storage, strict-mode, or long-cache
// parameters for any family. These are provider-level defaults, not only
// fallback-family fields, because specific families win before the catch-all.
const genericNim = applyFamilyCompat([baseModel("meta/llama-3.3-70b-instruct")])[0];
assert.equal(genericNim.compat?.supportsStore, false);
assert.equal(genericNim.compat?.supportsStrictMode, false);
assert.equal(genericNim.compat?.supportsLongCacheRetention, false);

const deepSeekNim = applyFamilyCompat([
  baseModel("deepseek-ai/deepseek-v4.1-flash"),
])[0];
assert.equal(deepSeekNim.compat?.supportsStrictMode, false);
assert.equal(deepSeekNim.compat?.supportsLongCacheRetention, false);
assert.equal(
  STATIC_MODELS.every(
    (model) =>
      model.compat?.supportsStrictMode === false &&
      model.compat?.supportsLongCacheRetention === false,
  ),
  true,
);

// 3) Model filter should exclude known embedding-only models.
assert.equal(STATIC_MODELS.some((model) => model.id === "baai/bge-m3"), false);

// Retired DeepSeek V4 endpoints must not resurface in the static list.
assert.equal(STATIC_MODEL_MAP.has("deepseek-ai/deepseek-v4-flash"), false);
assert.equal(STATIC_MODEL_MAP.has("deepseek-ai/deepseek-v4-pro"), false);
// End of life 2026-09-21 (HTTP 410 Gone) — removed from the catalog.
assert.equal(STATIC_MODEL_MAP.has("deepseek-ai/deepseek-v4-flash-0731"), false);
assert.equal(STATIC_MODEL_MAP.has("deepseek-ai/deepseek-v4.1-flash"), true);

// Retired 2026-07/08 (HTTP 410 Gone). Must not be re-added by future scraper runs.
const RETIRED_2026 = [
  "microsoft/phi-4-mini-instruct",
  "microsoft/phi-4-multimodal-instruct",
  "nvidia/nemotron-3-content-safety",
  "nvidia/nemotron-content-safety-reasoning-4b",
  "stockmark/stockmark-2-100b-instruct",
  "qwen/qwen3.5-122b-a10b",
  "mistralai/mistral-large-3-675b-instruct-2512",
  "abacusai/dracarys-llama-3.1-70b-instruct",
  "bytedance/seed-oss-36b-instruct",
  "google/gemma-2-2b-it",
  "google/gemma-3n-e2b-it",
  "google/gemma-3n-e4b-it",
  "meta/llama-4-maverick-17b-128e-instruct",
  "minimaxai/minimax-m2.7",
  "mistralai/ministral-14b-instruct-2512",
  "mistralai/mistral-small-4-119b-2603",
  "mistralai/mixtral-8x7b-instruct-v0.1",
  "nvidia/gliner-pii",
  "nvidia/ising-calibration-1-35b-a3b",
  "qwen/qwen3-next-80b-a3b-instruct",
  "qwen/qwen3.5-397b-a17b",
  "sarvamai/sarvam-m",
  "stepfun-ai/step-3.5-flash",
  "upstage/solar-10.7b-instruct",
  "mistralai/mistral-medium-3.5-128b",
];
for (const id of RETIRED_2026) {
  assert.equal(STATIC_MODEL_MAP.has(id), false, id);
}

// Retired 2026-08-28 → 2026-09-21 (HTTP 410 Gone). Each ID answers with an
// explicit "reached its end of life on <date>" body on every attempt and is
// absent from /v1/models; the /modelcard pages still return 200, so the
// aliveness sweep — not the build page — is the liveness signal.
const RETIRED_2026_09 = [
  "stepfun-ai/step-3.7-flash",
  "nvidia/nemotron-3-nano-30b-a3b",
  "openai/gpt-oss-120b",
  "minimaxai/minimax-m3",
  "deepseek-ai/deepseek-v4-pro-0813",
  "deepseek-ai/deepseek-v4-flash-0731",
];
for (const id of RETIRED_2026_09) {
  assert.equal(STATIC_MODEL_MAP.has(id), false, id);
}

// GLM 5.3 and 5.3 Flash: thinking is always on (pi must hide the off level),
// the effort ladder is exactly low/high/max, and clear_thinking is injected
// from metadata. Flash is multimodal upstream; GLM 5.3 itself is text-only.
const GLM_53_LEVELS = {
  off: null,
  minimal: null,
  low: "low",
  medium: null,
  high: "high",
  xhigh: null,
  max: "max",
};
for (const id of ["z-ai/glm-5.3-flash"]) {
  const glm = STATIC_MODEL_MAP.get(id);
  assert.equal(glm?.reasoning, true, id);
  assert.equal(glm?.contextWindow, 1048576, id);
  assert.equal(glm?.maxTokens, 131072, id);
  assert.equal(glm?.compat?.supportsReasoningEffort, true, id);
  assert.deepEqual(glm?.thinkingLevelMap, GLM_53_LEVELS, id);
  assert.deepEqual(
    glm?.exampleRequestExtra,
    { chat_template_kwargs: { clear_thinking: true } },
    id,
  );
}
assert.equal(STATIC_MODEL_MAP.has("z-ai/glm-5.3"), false);
assert.deepEqual(STATIC_MODEL_MAP.get("z-ai/glm-5.3-flash")?.input, ["text", "image"]);
assert.equal(classifyThinkingFormat("z-ai/glm-5.3"), "none");

// Mistral Large 4 uses top-level reasoning_effort and separate
// reasoning_content. Its dedicated family must win before the legacy Mistral
// rule so thinking is not replayed as text, and no custom transform applies.
const mistralLarge4 = STATIC_MODEL_MAP.get("mistralai/mistral-large-4-1t-a52b");
assert.ok(mistralLarge4);
assert.equal(mistralLarge4.reasoning, true);
assert.deepEqual(mistralLarge4.input, ["text", "image"]);
assert.equal(mistralLarge4.contextWindow, 262144);
assert.equal(mistralLarge4.maxTokens, 131072);
assert.equal(classifyThinkingFormat(mistralLarge4.id), "none");
assert.equal(mistralLarge4.compat?.supportsReasoningEffort, true);
assert.equal(mistralLarge4.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.equal(mistralLarge4.compat?.requiresThinkingAsText, undefined);
assert.deepEqual(mistralLarge4.thinkingLevelMap, {
  off: null,
  minimal: null,
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: null,
  max: null,
});
assert.equal(getReasoningCapability(mistralLarge4.id), MISTRAL_LARGE_4_REASONING_CAPABILITY);
assert.equal(MISTRAL_LARGE_4_REASONING_CAPABILITY.semantics.canDisable, false);
assert.deepEqual(MISTRAL_LARGE_4_REASONING_CAPABILITY.semantics.acceptedEfforts, ["low", "medium", "high"]);
assert.equal(MISTRAL_LARGE_4_REASONING_CAPABILITY.nimTransport.requestEncoding, "reasoning-effort");
assert.equal(MISTRAL_LARGE_4_REASONING_CAPABILITY.verification.streaming, "probe-passed");
assert.equal(MISTRAL_LARGE_4_REASONING_CAPABILITY.verification.tools, "probe-passed");

// A metadata-provided ladder must not change how other reasoning-effort models
// are presented: gpt-oss keeps its intentional minimal -> low alias.
assert.equal(STATIC_MODEL_MAP.get("openai/gpt-oss-20b")?.thinkingLevelMap?.minimal, "low");

// Ghost 2026-08: listed in the catalog but chat requests 404
// "Function not found for account" (dead routing, not EOL-announced).
const GHOST_2026_08 = [
  "01-ai/yi-large",
  "ai21labs/jamba-1.5-large-instruct",
  "databricks/dbrx-instruct",
  "deepseek-ai/deepseek-coder-6.7b-instruct",
  "google/gemma-2b",
  "google/gemma-3-12b-it",
  "google/gemma-3-4b-it",
  "ibm/granite-3.0-3b-a800m-instruct",
  "ibm/granite-3.0-8b-instruct",
  "meta/codellama-70b",
  "meta/llama2-70b",
  "microsoft/phi-3-vision-128k-instruct",
  "microsoft/phi-3.5-moe-instruct",
  "mistralai/codestral-22b-instruct-v0.1",
  "mistralai/mistral-7b-instruct-v0.3",
  "mistralai/mistral-large",
  "mistralai/mistral-large-2-instruct",
  "mistralai/mixtral-8x22b-v0.1",
  "moonshotai/kimi-k2.6",
  "nv-mistralai/mistral-nemo-12b-instruct",
  "nvidia/llama-3.1-nemotron-51b-instruct",
  "nvidia/llama-3.1-nemotron-70b-instruct",
  "nvidia/llama-3.1-nemotron-ultra-253b-v1",
  "nvidia/mistral-nemo-minitron-8b-8k-instruct",
  "nvidia/nemotron-4-340b-instruct",
  "nvidia/nemotron-nano-3-30b-a3b",
  "nvidia/vila",
  // Retired 2026-08-27 sweep (HTTP 410): Llama 3.x base generation,
  // Nemotron Super v1/v1.5 + Nano VL/Nano 9B v2 + Mini 4B, Inkling, GLM-5.2.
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
  "thinkingmachines/inkling",
  "z-ai/glm-5.2",
  "writer/palmyra-creative-122b",
  "writer/palmyra-fin-70b-32k",
  "writer/palmyra-med-70b",
  "writer/palmyra-med-70b-32k",
  "zyphra/zamba2-7b-instruct",
];
for (const id of GHOST_2026_08) {
  assert.equal(STATIC_MODEL_MAP.has(id), false, id);
}

// 4) Known models should still classify as expected.
assert.equal(
  classifyThinkingFormat("deepseek-ai/deepseek-v4.1-flash"),
  "deepseek-v4"
);
const deepseekV4Levels = {
  off: "none",
  minimal: null,
  low: null,
  medium: null,
  high: "high",
  xhigh: null,
  max: "max",
};
for (const modelId of ["deepseek-ai/deepseek-v4.1-flash"]) {
  const model = STATIC_MODEL_MAP.get(modelId);
  assert.deepEqual(model?.thinkingLevelMap, deepseekV4Levels, modelId);
}

// DeepSeek V4.1-Flash: multimodal, a 1,048,576-token combined window, and the
// same chat_template_kwargs thinking transport as the V4 Flash line — probed on
// 2026-09-25 (thinking:false suppressed reasoning, reasoning_effort "max"
// deepened it), so it inherits the deepseek-v4 family ladder and hidden
// intermediate levels. Its output cap is the card's 262,144-token default
// rather than the 1,048,576-token parameter maximum (which equals the whole
// context window).
const deepseekV41 = STATIC_MODEL_MAP.get("deepseek-ai/deepseek-v4.1-flash");
assert.ok(deepseekV41);
assert.equal(deepseekV41.reasoning, true);
assert.deepEqual(deepseekV41.input, ["text", "image"]);
assert.equal(deepseekV41.contextWindow, 1048576);
assert.equal(deepseekV41.maxTokens, 262144);
assert.equal(classifyThinkingFormat("deepseek-ai/deepseek-v4.1-flash"), "deepseek-v4");
assert.equal(deepseekV41.compat?.supportsReasoningEffort, true);
assert.equal(deepseekV41.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.equal(deepseekV41.compat?.maxTokensField, "max_tokens");
assert.deepEqual(deepseekV41.thinkingLevelMap, deepseekV4Levels);
assert.equal(classifyThinkingFormat("openai/gpt-oss-20b"), "none");
assert.equal(STATIC_MODEL_MAP.get("poolside/laguna-xs-2.1")?.reasoning, true);
assert.equal(STATIC_MODEL_MAP.get("poolside/laguna-xs-2.1")?.compat?.thinkingFormat, "qwen-chat-template");
// Explicit retirement: preserve historical handler/capability evidence without registering it.
assert.equal(STATIC_MODEL_MAP.has("moonshotai/kimi-k3"), false);
assert.equal(STATIC_MODEL_MAP.has("mistralai/mistral-nemotron"), false);
const museGlimmer = STATIC_MODEL_MAP.get("meta/muse-glimmer-30b");
assert.ok(museGlimmer);
assert.equal(museGlimmer.reasoning, true);
assert.deepEqual(museGlimmer.input, ["text", "image"]);
assert.equal(museGlimmer.contextWindow, 131072);
assert.equal(museGlimmer.maxTokens, 131072);
assert.equal(museGlimmer.compat?.supportsReasoningEffort, true);
assert.equal(museGlimmer.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.deepEqual(museGlimmer.thinkingLevelMap, {
  off: "none",
  minimal: "minimal",
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: "max",
  max: "max",
});

// Nemotron 3.5 Lightning 30B: nemotron-3-super-effort handler transport
// (enable_thinking + reasoning_budget), text-only, 1M context.
const nemotron35Lightning = STATIC_MODEL_MAP.get("nvidia/nemotron-3.5-lightning-30b-a3b");
assert.ok(nemotron35Lightning);
assert.equal(nemotron35Lightning.reasoning, true);
assert.deepEqual(nemotron35Lightning.input, ["text"]);
assert.equal(nemotron35Lightning.contextWindow, 1048576);
assert.equal(nemotron35Lightning.maxTokens, 32768);
assert.equal(nemotron35Lightning.reasoningBudget, 32768);
assert.equal(nemotron35Lightning.compat?.supportsReasoningEffort, true);
assert.equal(nemotron35Lightning.compat?.maxTokensField, "max_tokens");
assert.equal(classifyThinkingFormat("nvidia/nemotron-3.5-lightning-30b-a3b"), "nemotron-3-super-effort");
assert.deepEqual(nemotron35Lightning.thinkingLevelMap, {
  off: "none",
  minimal: "low",
  low: "low",
  medium: "high",
  high: "high",
  xhigh: "high",
});

// 5) Kimi K3 semantics and NIM transport remain separately recorded.
assert.equal(getReasoningCapability("moonshotai/kimi-k3"), KIMI_K3_REASONING_CAPABILITY);
assert.equal(KIMI_K3_REASONING_CAPABILITY.semantics.supportsEffort, true);
assert.deepEqual(KIMI_K3_REASONING_CAPABILITY.semantics.acceptedEfforts, ["low", "high", "max"]);
assert.equal(KIMI_K3_REASONING_CAPABILITY.verification.requestTransport, "probe-passed");
assert.equal(KIMI_K3_REASONING_CAPABILITY.verification.tools, "probe-passed");
assert.equal(KIMI_K3_REASONING_CAPABILITY.verification.streaming, "probe-passed");
// The dotted V4.1 release declares no Jinja template but implements the same
// kwargs protocol on the hosted endpoint (probed 2026-09-25), so its transport
// claims mirror what the probes observed.
assert.equal(getReasoningCapability("deepseek-ai/deepseek-v4.1-flash"), DEEPSEEK_V41_FLASH_REASONING_CAPABILITY);
assert.equal(DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.semantics.canDisable, true);
assert.deepEqual(DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.semantics.acceptedEfforts, ["none", "high", "max"]);
assert.equal(DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.nimTransport.requestEncoding, "chat-template-kwargs");
assert.equal(DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.verification.requestTransport, "probe-passed");
assert.equal(DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.verification.responseTransport, "probe-passed");
assert.equal(getReasoningCapability("poolside/laguna-xs-2.1"), LAGUNA_XS_21_REASONING_CAPABILITY);
assert.equal(LAGUNA_XS_21_REASONING_CAPABILITY.nimTransport.requestEncoding, "chat-template-kwargs");
assert.equal(LAGUNA_XS_21_REASONING_CAPABILITY.verification.requestTransport, "probe-passed");
assert.equal(LAGUNA_XS_21_REASONING_CAPABILITY.verification.streaming, "probe-passed");
assert.equal(getReasoningCapability("meta/muse-glimmer-30b"), MUSE_GLIMMER_30B_REASONING_CAPABILITY);
assert.equal(MUSE_GLIMMER_30B_REASONING_CAPABILITY.nimTransport.requestEncoding, "reasoning-effort");
assert.equal(MUSE_GLIMMER_30B_REASONING_CAPABILITY.verification.streaming, "probe-passed");
assert.equal(getReasoningCapability("z-ai/glm-5.3"), GLM_53_REASONING_CAPABILITY);
assert.equal(GLM_53_REASONING_CAPABILITY.nimTransport.requestEncoding, "reasoning-effort");
assert.equal(GLM_53_REASONING_CAPABILITY.semantics.canDisable, false);
assert.deepEqual(GLM_53_REASONING_CAPABILITY.semantics.acceptedEfforts, ["low", "high", "max"]);
assert.equal(GLM_53_REASONING_CAPABILITY.verification.requestTransport, "probe-passed");
assert.equal(GLM_53_REASONING_CAPABILITY.verification.tools, "probe-passed");


// 6) before_provider_request should skip models not in the NIM registry.
assert.equal(
  handleBeforeProviderRequest(
    { payload: { model: "openai/gpt-4o" } },
    { model: { provider: "openrouter" } as any },
  ),
  undefined
);

// 7) after_provider_response should only warn for NVIDIA rate limits.
// The function returns void and calls ctx.ui.notify(), so we mock the context.
function mockCtx(provider: string) {
  const notifications: Array<{ msg: string; level: string }> = [];
  return {
    model: { provider } as any,
    ui: { notify: (msg: string, level: string) => { notifications.push({ msg, level }); } },
    notifications,
  };
}

const ctx1 = mockCtx("openrouter");
handleAfterProviderResponse({ status: 429, headers: { "retry-after": "3" } }, ctx1 as any);
assert.equal(ctx1.notifications.length, 0, "non-nvidia-nim should not notify");

const ctx2 = mockCtx("nvidia-nim");
handleAfterProviderResponse({ status: 200, headers: { "retry-after": "3" } }, ctx2 as any);
assert.equal(ctx2.notifications.length, 0, "status 200 should not notify");

const ctx3 = mockCtx("nvidia-nim");
handleAfterProviderResponse({ status: 429, headers: { "retry-after": "3" } }, ctx3 as any);
assert.equal(ctx3.notifications.length, 1, "status 429 should notify");
assert.equal(ctx3.notifications[0].msg, "NVIDIA NIM rate-limited. Retry after 3.");
assert.equal(ctx3.notifications[0].level, "warning");

const ctx4 = mockCtx("nvidia-nim");
handleAfterProviderResponse({ status: 429, headers: {} }, ctx4 as any);
assert.equal(ctx4.notifications.length, 1, "429 without retry-after should notify");
assert.equal(ctx4.notifications[0].msg, "NVIDIA NIM rate-limited.");

// Also handle undefined ctx gracefully.
handleAfterProviderResponse({ status: 429, headers: {} }, undefined as any);

// 8) DeepSeek V4 rewrite should move thinking fields into chat_template_kwargs.
const deepseekPayload = {
  model: "deepseek-ai/deepseek-v4.1-flash",
  thinking: { type: "enabled" },
  reasoning_effort: "high",
  messages: [],
};
const rewritten = handleBeforeProviderRequest(
  { payload: deepseekPayload },
  { model: { provider: "nvidia-nim" } as any },
) as Record<string, unknown>;
assert.ok(rewritten);
assert.equal("thinking" in rewritten, false);
assert.equal("reasoning_effort" in rewritten, false);
assert.deepEqual(rewritten.chat_template_kwargs, {
  thinking: true,
  reasoning_effort: "high",
});

console.log("refactor checks passed");
