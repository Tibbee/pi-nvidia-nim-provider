import assert from "node:assert/strict";
import { STATIC_MODEL_MAP, getAllMetadata } from "../models/registry";
import { classifyThinkingFormat, findFamily } from "../config/model-families";
import { PROVIDER_MODEL_CONFIGS, handleBeforeProviderRequest } from "../index";
import { DEFAULT_NIM_IMAGE_MODEL_ID, NIM_IMAGE_MODELS, getNimImageCapability } from "../models/image-models";
import { getReasoningCapability } from "../models/capabilities";
import { auditChatModel, classifyAvailability } from "../tools/probe_shipped_alive";

for (const id of [
  "mistralai/mistral-nemotron", "moonshotai/kimi-k3",
  "deepseek-ai/deepseek-v4.1-flash", "google/diffusiongemma-26b-a4b-it", "google/gemma-4-31b-it",
  "meta/llama-3.2-11b-vision-instruct", "meta/llama-3.2-90b-vision-instruct", "meta/muse-glimmer-30b",
  "nvidia/nemotron-3-super-120b-a12b", "openai/gpt-oss-20b",
]) {
  assert.equal(STATIC_MODEL_MAP.has(id), false, id);
  assert.equal(getAllMetadata().some(m => m.id === id), false, `${id}: retired rows cannot re-enter the generated catalog`);
}
// The previously scheduled retirement is now confirmed by hosted HTTP 410.
assert.equal(STATIC_MODEL_MAP.has("z-ai/glm-5.3"), false);
assert.equal(getAllMetadata().some(m => m.id === "z-ai/glm-5.3"), false);
const step = STATIC_MODEL_MAP.get("stepfun-ai/step-5-preview")!;
assert.ok(step);
assert.deepEqual(step.input, ["text", "image"]);
assert.equal(step.contextWindow, 1048576);
assert.equal(step.maxTokens, 131072);
assert.equal(step.reasoning, true);
assert.equal(step.compat?.supportsReasoningEffort, true);
assert.equal(step.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.deepEqual(step.thinkingLevelMap, { off: null, minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: null });
assert.equal(getReasoningCapability(step.id)?.semantics.canDisable, false);
assert.equal(classifyThinkingFormat(step.id), "none");

const mini = STATIC_MODEL_MAP.get("minimaxai/minimax-m3.1-flash")!;
assert.ok(mini);
assert.equal(mini.contextWindow, 1000000, "retain the user-selected 1M context trial");
assert.equal(mini.maxTokens, 65536);
assert.deepEqual(mini.input, ["text", "image"], "video is not a Pi chat input type");
assert.equal(mini.reasoning, true);
assert.equal(mini.reasoningBudget, undefined);
assert.equal(mini.compat?.supportsReasoningEffort, true);
assert.equal(mini.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.deepEqual(mini.thinkingLevelMap, { off: null, minimal: null, low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" });
assert.deepEqual(getReasoningCapability(mini.id)?.semantics.acceptedEfforts, ["low", "medium", "high", "xhigh", "max"]);

const bolt = STATIC_MODEL_MAP.get("nvidia/nemotron-3.5-bolt-e4b")!;
assert.ok(bolt);
assert.equal(bolt.contextWindow, 65536);
assert.equal(bolt.maxTokens, 32768, "leave input room within the shared context");
assert.deepEqual(bolt.input, ["text"]);
assert.equal(bolt.reasoning, true);
assert.equal(bolt.reasoningBudget, undefined, "specific Bolt family must precede generic Nemotron");
assert.equal(findFamily(bolt.id)?.name, "nemotron-3.5-bolt");
assert.equal(bolt.compat?.thinkingFormat, "qwen-chat-template");
assert.equal(bolt.compat?.supportsReasoningEffort, false);
assert.equal(bolt.compat?.supportsDeveloperRole, true);
assert.deepEqual(bolt.thinkingLevelMap, { off: "none", minimal: null, low: null, medium: null, high: "high", xhigh: null, max: null });
assert.equal(getReasoningCapability(bolt.id)?.semantics.canDisable, true);

const mistralLarge4 = STATIC_MODEL_MAP.get("mistralai/mistral-large-4-1t-a52b")!;
assert.ok(mistralLarge4);
assert.equal(mistralLarge4.contextWindow, 262144, "hosted card context wins over the reference's 1M");
assert.equal(mistralLarge4.maxTokens, 131072);
assert.deepEqual(mistralLarge4.input, ["text", "image"]);
assert.equal(mistralLarge4.reasoning, true);
assert.equal(mistralLarge4.reasoningBudget, undefined);
assert.equal(findFamily(mistralLarge4.id)?.name, "mistral-large-4");
assert.equal(mistralLarge4.compat?.supportsReasoningEffort, true);
assert.equal(mistralLarge4.compat?.requiresReasoningContentOnAssistantMessages, true);
assert.equal(mistralLarge4.compat?.requiresThinkingAsText, undefined);
assert.deepEqual(mistralLarge4.thinkingLevelMap, { off: null, minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: null });
assert.deepEqual(getReasoningCapability(mistralLarge4.id)?.semantics.acceptedEfforts, ["low", "medium", "high"]);
assert.equal(getReasoningCapability(mistralLarge4.id)?.semantics.canDisable, false);

const kimiPro = STATIC_MODEL_MAP.get("moonshotai/kimi-k3.1-pro")!;
assert.ok(kimiPro);
assert.deepEqual(kimiPro.input, ["text", "image"]);
assert.equal(kimiPro.contextWindow, 1048576);
assert.equal(kimiPro.maxTokens, 65536);
assert.equal(kimiPro.reasoning, true);
assert.equal(classifyThinkingFormat(kimiPro.id), "none", "K3.1 Pro must bypass the retired K3 thinking transform");
assert.deepEqual(kimiPro.thinkingLevelMap, { off: null, minimal: null, low: "low", medium: "medium", high: "high", xhigh: null, max: "max" });

for (const id of ["thinkingmachines/inkling-2-small", "thinkingmachines/inkling-2-mini"]) {
  const inkling = STATIC_MODEL_MAP.get(id);
  assert.ok(inkling);
  assert.deepEqual(inkling.input, ["text", "image"]);
  assert.equal(inkling.contextWindow, 1000000);
  assert.equal(inkling.maxTokens, 131072);
  assert.equal(inkling.reasoning, true);
  assert.equal(inkling.compat?.supportsDeveloperRole, false);
  assert.equal(inkling.compat?.supportsReasoningEffort, true);
  assert.equal(inkling.compat?.requiresReasoningContentOnAssistantMessages, true);
  assert.deepEqual(inkling.thinkingLevelMap, { off: null, minimal: "minimal", low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" });
  assert.equal(getReasoningCapability(id)?.semantics.canDisable, false);
}

const deciderId = "perplexity-ai/pplx-decider-v1.3";
const decider = PROVIDER_MODEL_CONFIGS.find((model) => model.id === deciderId);
assert.ok(decider && "type" in decider);
assert.equal(decider.type, "classifier");
assert.deepEqual(decider.input, ["text"]);
assert.equal(STATIC_MODEL_MAP.has(deciderId), false);
assert.equal(STATIC_MODEL_MAP.size, 13);
assert.equal(PROVIDER_MODEL_CONFIGS.length, 16, "13 chat models, two image models, and one classifier");

const vl = STATIC_MODEL_MAP.get("nvidia/nemotron-3.5-super-vl-120b-a12b")!;
assert.ok(vl);
assert.deepEqual(vl.input, ["text", "image"]);
assert.equal(vl.contextWindow, 262144, "hosted configuration wins over the upstream 1M architecture");
assert.equal(vl.maxTokens, 131072);
assert.equal(vl.reasoningBudget, undefined, "do not inherit generic Nemotron's undocumented budget");
assert.equal(findFamily(vl.id)?.name, "nemotron-3.5-super-vl");
assert.equal(classifyThinkingFormat(vl.id), "nemotron-3-super-effort");
assert.deepEqual(vl.thinkingLevelMap, { off: "none", minimal: null, low: "low", medium: null, high: "high", xhigh: null, max: null });
assert.equal(vl.compat?.requiresReasoningContentOnAssistantMessages, true);
// Switching from low back to high removes stale low_effort.
const payload = { model: vl.id, reasoning_effort: "high", chat_template_kwargs: { low_effort: true }, max_tokens: 128 };
handleBeforeProviderRequest({ payload }, { model: { provider: "nvidia-nim" } as never });
assert.deepEqual(payload.chat_template_kwargs, { enable_thinking: true });

assert.equal(DEFAULT_NIM_IMAGE_MODEL_ID, "black-forest-labs/flux-3-image-klein");
assert.deepEqual(NIM_IMAGE_MODELS.map(m => m.id), [DEFAULT_NIM_IMAGE_MODEL_ID, "black-forest-labs/flux.2-klein-4b"]);
assert.equal(PROVIDER_MODEL_CONFIGS.some(m => m.id === "black-forest-labs/flux.2-klein-4b"), true);
assert.equal(getNimImageCapability("black-forest-labs/flux.2-klein-4b")?.promptMaxLength, 800);
assert.equal(getNimImageCapability(DEFAULT_NIM_IMAGE_MODEL_ID)?.endpoint,
  "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux-3-image-klein");

assert.equal(classifyAvailability(410, "This model has reached its end of life"), "retired");
for (const status of [undefined, 400, 401, 402, 403, 404, 422, 429, 500, 503, 504]) {
  assert.equal(classifyAvailability(status, "Function not found for account"), "inconclusive");
}
assert.equal(classifyAvailability(410, "unknown gateway response"), "inconclusive");
assert.equal(classifyAvailability(200), "responding");
const notice = "The model has reached its end of life on 2026-11-12T09:00:00Z and is no longer available.";
assert.equal(classifyAvailability(410, notice, Date.parse("2026-11-12T08:59:59Z")), "inconclusive");
assert.equal(classifyAvailability(410, notice, Date.parse("2026-11-12T09:00:00Z")), "retired");
const fetchBeforeAudit = globalThis.fetch;
try {
  globalThis.fetch = async () => Response.json({ detail: notice }, { status: 410 });
  const audit = await auditChatModel("test/model", "test-key");
  assert.equal(audit.retirementDate, "2026-11-12");
} finally {
  globalThis.fetch = fetchBeforeAudit;
}
console.log("model release and retirement-policy tests passed");
