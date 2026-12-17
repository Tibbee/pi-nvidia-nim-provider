import assert from "node:assert/strict";
import {
  compareOfficialWithExtension,
  comparisonToMarkdown,
  type ComparableModel,
} from "../tools/compare_pi_nvidia";
import { DEFAULT_NIM_IMAGE_MODEL_ID, NIM_IMAGE_MODELS } from "../models/image-models";
import { NIM_CLASSIFIER_MODELS } from "../models/classifier-models";
import { STATIC_MODELS } from "../models/registry";

const officialModels: ComparableModel[] = [
  {
    id: "vendor/shared-model",
    api: "openai-completions",
    provider: "nvidia",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    headers: { "NVCF-POLL-SECONDS": "3600" },
    reasoning: true,
    input: ["text", "image"],
    cost: { input: 0.5, output: 2, cacheRead: 0.1, cacheWrite: 0 },
    contextWindow: 131072,
    maxTokens: 32768,
    compat: {
      supportsStore: false,
      supportsDeveloperRole: false,
      supportsReasoningEffort: false,
      maxTokensField: "max_tokens",
      supportsStrictMode: false,
      supportsLongCacheRetention: false,
    },
  },
  {
    id: "vendor/official-only",
    reasoning: false,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 4096,
  },
];

const extensionModels: ComparableModel[] = [
  {
    id: "vendor/shared-model",
    api: "openai-completions",
    provider: "nvidia-nim",
    baseUrl: "https://integrate.api.nvidia.com/v1",
    headers: { "NVCF-POLL-SECONDS": "3600" },
    reasoning: true,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 262144,
    maxTokens: 16384,
    reasoningBudget: 32768,
    compat: {
      supportsStore: false,
      supportsDeveloperRole: false,
      supportsReasoningEffort: true,
      maxTokensField: "max_tokens",
      supportsStrictMode: false,
      supportsLongCacheRetention: false,
      requiresReasoningContentOnAssistantMessages: true,
    },
  },
  {
    id: "vendor/extension-only",
    reasoning: true,
    input: ["text", "image"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 1048576,
    maxTokens: 65536,
  },
];

const report = compareOfficialWithExtension(officialModels, extensionModels, {
  officialProviderId: "nvidia",
  extensionProviderId: "nvidia-nim",
  officialProviderSource: "test-provider",
});

assert.deepEqual(report.counts, {
  official: 2,
  extension: 2,
  shared: 1,
  officialOnly: 1,
  extensionOnly: 1,
  differingShared: 1,
});
assert.deepEqual(report.sharedModelIds, ["vendor/shared-model"]);
assert.deepEqual(report.officialOnlyModels, ["vendor/official-only"]);
assert.deepEqual(report.extensionOnlyModels, ["vendor/extension-only"]);

const shared = report.sharedModels[0];
assert.ok(shared);
assert.deepEqual(shared.parameterDifferences.input, {
  official: ["text", "image"],
  extension: ["text"],
});
assert.deepEqual(shared.parameterDifferences.cost, {
  official: { input: 0.5, output: 2, cacheRead: 0.1, cacheWrite: 0 },
  extension: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
});
assert.deepEqual(shared.compatDifferences.changed.supportsReasoningEffort, {
  official: false,
  extension: true,
});
assert.deepEqual(shared.compatDifferences.extensionOnly, {
  requiresReasoningContentOnAssistantMessages: true,
});
assert.equal(Object.keys(shared.compatDifferences.officialOnly).length, 0);

const keyOrderReport = compareOfficialWithExtension(
  [
    {
      id: "vendor/key-order",
      exampleRequestExtra: { zebra: true, alpha: 1 },
    },
  ],
  [
    {
      id: "vendor/key-order",
      exampleRequestExtra: { alpha: 1, zebra: true },
    },
  ],
);
assert.equal(Object.keys(keyOrderReport.sharedModels[0]!.parameterDifferences).length, 0);

assert.match(comparisonToMarkdown(report), /vendor\/shared-model/);
assert.match(comparisonToMarkdown(report), /Official-only models/);

const capabilityReport = compareOfficialWithExtension(officialModels, [...STATIC_MODELS, ...NIM_IMAGE_MODELS, ...NIM_CLASSIFIER_MODELS]);
const rows = capabilityReport.capabilities.rows;
const rowFor = (id: string) => rows.find((row) => row.id === id)!;
assert.equal(capabilityReport.counts.extension, STATIC_MODELS.length, "existing counts remain chat-only");
assert.equal(rows.length, officialModels.length + STATIC_MODELS.length + NIM_IMAGE_MODELS.length + NIM_CLASSIFIER_MODELS.length);
assert.deepEqual(rowFor("vendor/shared-model").thinkingLevels, ["off", "minimal", "low", "medium", "high"]);
assert.deepEqual(rowFor("vendor/official-only").thinkingLevels, ["off"]);
const glm = rowFor("z-ai/glm-5.3-flash");
assert.deepEqual(glm.thinkingLevels, ["low", "high", "max"]);
assert.deepEqual(glm.imageCapabilities, ["vision"]);
assert.equal(glm.toolCalling, "probe-verified");
assert.deepEqual(rowFor("minimaxai/minimax-m3.1-flash").thinkingLevels, ["low", "medium", "high", "xhigh", "max"]);
assert.equal(rowFor("moonshotai/kimi-k3.1-pro").toolCalling, "documented");
const inkling = rowFor("thinkingmachines/inkling-2-small");
assert.deepEqual(inkling.thinkingLevels, ["minimal", "low", "medium", "high", "xhigh", "max"]);
assert.deepEqual(inkling.imageCapabilities, ["vision"]);
assert.equal(inkling.toolCalling, "probe-verified");
const mini = rowFor("thinkingmachines/inkling-2-mini");
assert.deepEqual(mini.thinkingLevels, inkling.thinkingLevels);
assert.deepEqual(mini.imageCapabilities, ["vision"]);
assert.equal(mini.toolCalling, "probe-verified");
assert.equal(rowFor("nvidia/nemotron-3.5-decision-8b").type, "classifier");
assert.equal(rowFor("qwen/qwen4-35b-a3b").toolCalling, "probe-verified");
const decider = rowFor("perplexity-ai/pplx-decider-v1.3");
assert.equal(decider.type, "classifier");
assert.deepEqual(decider.thinkingLevels, []);
assert.deepEqual(decider.imageCapabilities, []);
assert.equal(decider.toolCalling, null);
assert.equal(rowFor("poolside/laguna-xs-2.1").toolCalling, "unknown");
const flux3 = rowFor(DEFAULT_NIM_IMAGE_MODEL_ID);
assert.deepEqual(flux3.thinkingLevels, []);
assert.deepEqual(flux3.imageCapabilities, ["generation", "layout"]);
assert.ok(flux3.generationVerifiedAt);
assert.equal(flux3.toolCalling, null);
assert.deepEqual(rowFor("black-forest-labs/flux.2-klein-4b").imageCapabilities, ["generation"]);

const filtered = compareOfficialWithExtension([STATIC_MODELS.find(({ id }) => id === glm.id)!], STATIC_MODELS, {
  capabilityFilters: { catalog: "extension", model: "GLM", thinking: "max", image: "vision", tools: "probe-verified" },
});
assert.deepEqual(filtered.capabilities.rows, [glm]);
assert.equal(filtered.counts.shared, 1);
const tableOnly = comparisonToMarkdown(filtered, true);
assert.match(tableOnly, /z-ai\/glm-5\.3-flash.*low, high, max.*vision.*probe-verified/);
assert.doesNotMatch(tableOnly, /## Counts|## Parameter differences/);
const unmatched = compareOfficialWithExtension([], NIM_IMAGE_MODELS, { capabilityFilters: { image: "editing" } });
assert.deepEqual(unmatched.capabilities.rows, []);
assert.match(comparisonToMarkdown(unmatched, true), /No models match these filters/);

console.log("pi provider comparison checks passed");
