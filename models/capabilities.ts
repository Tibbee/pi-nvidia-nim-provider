/**
 * Evidence-aware reasoning capabilities.
 *
 * Model semantics describe what the upstream model claims to support. NIM
 * transport describes the wire shape we may need at NVIDIA's hosted endpoint.
 * These are intentionally separate because an upstream capability does not
 * prove that the hosted endpoint exposes the same request fields.
 */
export type VerificationState =
  | "claimed"
  | "documented"
  | "probe-passed"
  | "probe-failed"
  | "unknown";

export interface ReasoningSemantics {
  defaultEnabled: boolean;
  canDisable: boolean;
  supportsEffort: boolean;
  acceptedEfforts: readonly string[];
  effectiveEffortMapping: Readonly<Record<string, string>>;
  supportsInterleavedThinking: boolean | "unknown";
  supportsPreservedThinking: boolean | "unknown";
  responseField: "reasoning_content" | "reasoning" | "inline";
}

export interface NimReasoningTransport {
  requestEncoding:
    | "server-default"
    | "top-level-thinking"
    | "chat-template-kwargs"
    | "chat-template-kwargs+reasoning-effort"
    | "reasoning-effort"
    | "system-prompt"
    | "unknown";
  responseEncoding:
    | "reasoning_content"
    | "reasoning"
    | "inline-tags"
    | "content"
    | "unknown";
}

export interface ReasoningVerification {
  semantics: VerificationState;
  requestTransport: VerificationState;
  responseTransport: VerificationState;
  streaming: VerificationState;
  tools: VerificationState;
  preservedThinking: VerificationState;
}

export interface ReasoningCapability {
  modelId: string;
  semantics: ReasoningSemantics;
  nimTransport: NimReasoningTransport;
  verification: ReasoningVerification;
}

/**
 * DeepSeek V4.1-Flash hosted-NIM observation.
 *
 * The dotted V4.1 release declares no Jinja chat template of its own, but the
 * hosted endpoint implements the same protocol as the V4 Flash line: probes on
 * 2026-09-25 confirmed chat_template_kwargs control. On one prompt (temperature
 * 0, seed 42) the unparameterised baseline streamed separate reasoning_content
 * (74 reasoning chars), `thinking: false` with `reasoning_effort: "none"`
 * suppressed it entirely (0 chars, content only), `"high"` matched the
 * baseline, and `"max"` deepened it to 122 chars — the off/high/max ladder the
 * V4 Flash family exposes. `"low"` also completed (67 chars) but stays hidden:
 * the delta is within single-sample noise. Top-level `reasoning_effort` (string
 * `"none"` and numeric `100`) returned HTTP 504 with no usable body, so the
 * kwargs transport is the only verified one, and DeepSeek's numeric 1-100
 * reference-encoding effort remains unreachable through the hosted API.
 *
 * The endpoint is capacity-constrained rather than broken: `/v1/models` answers
 * in ~200 ms, while accepted completions queued ~198 s before the first byte
 * and earlier sessions saw no response headers at all.
 *
 * References:
 * - https://build.nvidia.com/deepseek-ai/deepseek-v4.1-flash
 * - https://docs.api.nvidia.com/nim/reference/nvidia-deepseek-v4_1-flash
 */
export const DEEPSEEK_V41_FLASH_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "deepseek-ai/deepseek-v4.1-flash",
  semantics: {
    defaultEnabled: true,
    canDisable: true,
    supportsEffort: true,
    acceptedEfforts: ["none", "high", "max"],
    effectiveEffortMapping: {
      off: "none",
      high: "high",
      max: "max",
    },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: {
    requestEncoding: "chat-template-kwargs",
    responseEncoding: "reasoning_content",
  },
  verification: {
    semantics: "probe-passed",
    requestTransport: "probe-passed",
    responseTransport: "probe-passed",
    streaming: "probe-passed",
    tools: "documented",
    preservedThinking: "unknown",
  },
};

/**
 * Poolside Laguna XS 2.1 hosted-NIM observation. The endpoint switches
 * reasoning with chat_template_kwargs.enable_thinking and returns separate
 * reasoning_content when enabled.
 *
 * References:
 * - https://build.nvidia.com/poolside/laguna-xs-2.1
 * - https://huggingface.co/poolside/Laguna-XS-2.1
 */
export const LAGUNA_XS_21_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "poolside/laguna-xs-2.1",
  semantics: {
    defaultEnabled: false,
    canDisable: true,
    supportsEffort: false,
    acceptedEfforts: [],
    effectiveEffortMapping: {
      off: "disabled",
      minimal: "enabled",
      low: "enabled",
      medium: "enabled",
      high: "enabled",
      xhigh: "enabled",
    },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: {
    requestEncoding: "chat-template-kwargs",
    responseEncoding: "reasoning_content",
  },
  verification: {
    semantics: "documented",
    requestTransport: "probe-passed",
    responseTransport: "probe-passed",
    streaming: "probe-passed",
    tools: "unknown",
    preservedThinking: "unknown",
  },
};

/**
 * Muse Glimmer hosted-NIM observation. NVIDIA documents text/image input,
 * a 131,072-token context, top-level reasoning_effort, tool requests, and
 * separate reasoning_content. Live probes confirmed streaming, usage, and
 * reasoning_content; the hosted endpoint still emitted reasoning for `none`,
 * so disabling reasoning is not treated as verified.
 *
 * References:
 * - https://build.nvidia.com/meta/muse-glimmer-30b
 * - https://docs.api.nvidia.com/nim/reference/meta-muse-glimmer-30b
 * - https://docs.api.nvidia.com/nim/reference/meta-muse-glimmer-30b-infer
 */
export const MUSE_GLIMMER_30B_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "meta/muse-glimmer-30b",
  semantics: {
    defaultEnabled: true,
    canDisable: false,
    supportsEffort: true,
    acceptedEfforts: ["none", "minimal", "low", "medium", "high", "max"],
    effectiveEffortMapping: {
      off: "none (accepted, but reasoning still observed)",
      minimal: "minimal",
      low: "low",
      medium: "medium",
      high: "high",
      xhigh: "max",
      max: "max",
    },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: {
    requestEncoding: "reasoning-effort",
    responseEncoding: "reasoning_content",
  },
  verification: {
    semantics: "documented",
    requestTransport: "probe-passed",
    responseTransport: "probe-passed",
    streaming: "probe-passed",
    tools: "documented",
    preservedThinking: "unknown",
  },
};

/**
 * Moonshot Kimi K3 hosted-NIM observation. The model is live on the API
 * (moonshotai/kimi-k3) but unlisted from the build page's catalog and the
 * API reference does not cover it, so the evidence below comes from live
 * probes against the hosted endpoint (2026-08-27): the boolean
 * chat_template_kwargs thinking toggle, separate reasoning_content,
 * streaming, OpenAI-format tool calls, and image input. Thinking effort
 * follows NVIDIA's own build-card documentation (2026-08-28):
 * reasoningEffortValues low | high | max, and the card's canonical
 * example sends top-level reasoning_effort with no kwargs — confirmed
 * running clean on the hosted endpoint. The depth difference between
 * levels is not yet measured under the free tier's capacity limits. Context is the 1M
 * spec Moonshot ships upstream (NVIDIA does not host reduced context
 * windows); max output is a lineage estimate from Kimi K2.6. Practical
 * caveat: probe latency ranged 1-46 s; treat the endpoint as
 * capacity-constrained and expect intermittent slowness.
 *
 * References:
 * - https://build.nvidia.com/moonshotai/kimi-k3 (card reachable but unlisted)
 * - https://platform.moonshot.ai (upstream Kimi K3 spec)
 */
export const KIMI_K3_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "moonshotai/kimi-k3",
  semantics: {
    defaultEnabled: true,
    canDisable: true,
    supportsEffort: true,
    acceptedEfforts: ["low", "high", "max"],
    effectiveEffortMapping: {
      off: "none",
      low: "low",
      high: "high",
      max: "max",
    },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: {
    requestEncoding: "chat-template-kwargs",
    responseEncoding: "reasoning_content",
  },
  verification: {
    semantics: "probe-passed",
    requestTransport: "probe-passed",
    responseTransport: "probe-passed",
    streaming: "probe-passed",
    tools: "probe-passed",
    preservedThinking: "unknown",
  },
};

/**
 * GLM 5.3 hosted-NIM observation.
 *
 * Thinking is always on: NVIDIA's card states that the generation prompt opens
 * a think block unconditionally, and live requests with `enable_thinking: false`
 * or `thinking: {type: "disabled"}` still produced separate reasoning_content.
 * The effort ladder is documented as low/high/max (default max; any other value
 * falls back to max) and live probes on the hosted endpoint confirmed the depth
 * ordering (low 11 / max 477 reasoning chars on the same prompt). `clear_thinking`
 * defaults to false in the chat template, so chat scenarios pass true explicitly
 * through chat_template_kwargs. The build-page slug is `z-ai/glm-5-3`, not the
 * dotted API ID.
 *
 * References:
 * - https://build.nvidia.com/z-ai/glm-5-3 (card)
 * - https://recipes.vllm.ai/zai-org/GLM-5.3
 * - https://huggingface.co/zai-org/GLM-5.3
 */
export const GLM_53_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "z-ai/glm-5.3",
  semantics: {
    defaultEnabled: true,
    canDisable: false,
    supportsEffort: true,
    acceptedEfforts: ["low", "high", "max"],
    effectiveEffortMapping: {
      low: "low",
      high: "high",
      max: "max",
    },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: false,
    responseField: "reasoning_content",
  },
  nimTransport: {
    requestEncoding: "reasoning-effort",
    responseEncoding: "reasoning_content",
  },
  verification: {
    semantics: "documented",
    requestTransport: "probe-passed",
    responseTransport: "probe-passed",
    streaming: "probe-passed",
    tools: "probe-passed",
    preservedThinking: "documented",
  },
};

/** NVIDIA hosted Step 5 schema + streamed response observed 2026-10-17.
 * https://docs.api.nvidia.com/nim/reference/stepfun-ai-step-5-preview-infer
 * Updated 2026-11-03: StepFun documents low/medium/high and hosted settings
 * are admitted. No verified disable mode; false can expose inline think tags.
 * https://platform.stepfun.ai/docs/en/guides/models/step-5-preview
 */
export const STEP_5_PREVIEW_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "stepfun-ai/step-5-preview",
  semantics: {
    defaultEnabled: true, canDisable: false, supportsEffort: true,
    acceptedEfforts: ["low", "medium", "high"], effectiveEffortMapping: { low: "low", medium: "medium", high: "high" },
    supportsInterleavedThinking: "unknown", supportsPreservedThinking: true,
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "reasoning-effort", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "documented", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "documented", preservedThinking: "documented",
  },
};

/** Hosted Super VL config is 262144 tokens (upstream architecture supports 1M).
 * https://build.nvidia.com/nvidia/nemotron-3.5-super-vl-120b-a12b
 * Playground snippets translate none/low/high to enable_thinking/low_effort.
 * Effort depth, tool round trips, video input and preserved reasoning are not live-qualified here.
 */
export const NEMOTRON_35_SUPER_VL_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "nvidia/nemotron-3.5-super-vl-120b-a12b",
  semantics: {
    defaultEnabled: true, canDisable: true, supportsEffort: true,
    acceptedEfforts: ["none", "low", "high"],
    effectiveEffortMapping: { off: "none", low: "low", high: "high" },
    supportsInterleavedThinking: "unknown", supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "chat-template-kwargs", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "documented", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "documented", preservedThinking: "unknown",
  },
};

/** Hosted MiniMax M3.1 Flash, 2026-10-25. All five documented top-level
 * efforts were admitted, with separate reasoning_content on reasoning tasks.
 * Trace lengths are samples, not proof of effort ordering or an off mode.
 * https://build.nvidia.com/minimaxai/minimax-m3.1-flash/modelcard
 */
export const MINIMAX_M31_FLASH_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "minimaxai/minimax-m3.1-flash",
  semantics: {
    defaultEnabled: true, canDisable: false, supportsEffort: true,
    acceptedEfforts: ["low", "medium", "high", "xhigh", "max"],
    effectiveEffortMapping: { low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" },
    supportsInterleavedThinking: "unknown", supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "reasoning-effort", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "documented", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "probe-passed", preservedThinking: "documented",
  },
};

/** Hosted Mistral Large 4, probed 2026-10-30. Top-level reasoning_effort
 *  low/medium/high all returned HTTP 200 with separate reasoning_content;
 *  none and max returned HTTP 400, so thinking cannot be disabled and high
 *  is the vendor default. A streaming request produced reasoning deltas and
 *  a normal stop, and an in-memory PNG data URL was accepted. The 262,144
 *  max_tokens ceiling and the 131,072 operating allowance were admitted, and
 *  an assistant reasoning_content replay was accepted; the build card reports
 *  a 262,144-token context while NVIDIA's reference and the vendor card
 *  describe 1M, so the extension registers the hosted configuration. A forced
 *  record_number call returned OpenAI-format tool_calls, and its tool-result
 *  continuation returned HTTP 200. Structured outputs remain documented only.
 * https://build.nvidia.com/mistralai/mistral-large-4-1t-a52b
 * https://docs.api.nvidia.com/nim/reference/mistralai-mistral-large-4-1t-a52b-infer
 */
export const MISTRAL_LARGE_4_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "mistralai/mistral-large-4-1t-a52b",
  semantics: {
    defaultEnabled: true, canDisable: false, supportsEffort: true,
    acceptedEfforts: ["low", "medium", "high"],
    effectiveEffortMapping: { low: "low", medium: "medium", high: "high" },
    supportsInterleavedThinking: "unknown", supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "reasoning-effort", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "documented", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "probe-passed", preservedThinking: "unknown",
  },
};

/** Hosted Bolt public ID answered without a staging-prefix rewrite on
 * 2026-10-25. enable_thinking=false returned no reasoning; true returned
 * separate reasoning_content. It must not inherit generic Nemotron budgets.
 * https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-bolt-e4b-infer
 */
export const NEMOTRON_35_BOLT_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "nvidia/nemotron-3.5-bolt-e4b",
  semantics: {
    defaultEnabled: true, canDisable: true, supportsEffort: false,
    acceptedEfforts: [], effectiveEffortMapping: { off: "none", high: "on" },
    supportsInterleavedThinking: "unknown", supportsPreservedThinking: "unknown",
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "chat-template-kwargs", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "documented", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "probe-passed", preservedThinking: "documented",
  },
};

/** Hosted Inkling 2 Small, probed 2026-12-03. The API accepts minimal through
 * max, and none still emits reasoning. Verified streaming, PNG input, and
 * an automatic tool call followed by a tool result with reasoning replay.
 * https://build.nvidia.com/thinkingmachines/inkling-2-small/apireference
 */
export const INKLING_2_SMALL_REASONING_CAPABILITY: ReasoningCapability = {
  modelId: "thinkingmachines/inkling-2-small",
  semantics: {
    defaultEnabled: true, canDisable: false, supportsEffort: true,
    acceptedEfforts: ["minimal", "low", "medium", "high", "xhigh", "max"],
    effectiveEffortMapping: { minimal: "minimal", low: "low", medium: "medium", high: "high", xhigh: "xhigh", max: "max" },
    supportsInterleavedThinking: "unknown",
    supportsPreservedThinking: true,
    responseField: "reasoning_content",
  },
  nimTransport: { requestEncoding: "reasoning-effort", responseEncoding: "reasoning_content" },
  verification: {
    semantics: "probe-passed", requestTransport: "probe-passed", responseTransport: "probe-passed",
    streaming: "probe-passed", tools: "probe-passed", preservedThinking: "probe-passed",
  },
};

const CAPABILITIES = new Map<string, ReasoningCapability>([
  // Mini independently passed the same hosted probes on 2026-12-10.
  ["thinkingmachines/inkling-2-mini", {
    ...INKLING_2_SMALL_REASONING_CAPABILITY,
    modelId: "thinkingmachines/inkling-2-mini",
  }],
  [INKLING_2_SMALL_REASONING_CAPABILITY.modelId, INKLING_2_SMALL_REASONING_CAPABILITY],
  [MISTRAL_LARGE_4_REASONING_CAPABILITY.modelId, MISTRAL_LARGE_4_REASONING_CAPABILITY],
  [MINIMAX_M31_FLASH_REASONING_CAPABILITY.modelId, MINIMAX_M31_FLASH_REASONING_CAPABILITY],
  [NEMOTRON_35_BOLT_REASONING_CAPABILITY.modelId, NEMOTRON_35_BOLT_REASONING_CAPABILITY],
  [STEP_5_PREVIEW_REASONING_CAPABILITY.modelId, STEP_5_PREVIEW_REASONING_CAPABILITY],
  [NEMOTRON_35_SUPER_VL_REASONING_CAPABILITY.modelId, NEMOTRON_35_SUPER_VL_REASONING_CAPABILITY],
  [DEEPSEEK_V41_FLASH_REASONING_CAPABILITY.modelId, DEEPSEEK_V41_FLASH_REASONING_CAPABILITY],
  [GLM_53_REASONING_CAPABILITY.modelId, GLM_53_REASONING_CAPABILITY],
  [KIMI_K3_REASONING_CAPABILITY.modelId, KIMI_K3_REASONING_CAPABILITY],
  [LAGUNA_XS_21_REASONING_CAPABILITY.modelId, LAGUNA_XS_21_REASONING_CAPABILITY],
  [MUSE_GLIMMER_30B_REASONING_CAPABILITY.modelId, MUSE_GLIMMER_30B_REASONING_CAPABILITY],
]);

export function getReasoningCapability(modelId: string): ReasoningCapability | undefined {
  return CAPABILITIES.get(modelId);
}

// Tool-call evidence recorded in the README compatibility matrix for models
// without a full reasoning record above. Keep this independent of ID heuristics.
const ADDITIONAL_TOOL_CALLING = new Map<string, VerificationState>([
  ["moonshotai/kimi-k3.1-pro", "documented"],
  ["nvidia/nemotron-3.5-lightning-30b-a3b", "probe-passed"],
  ["z-ai/glm-5.3-flash", "probe-passed"],
]);

export function getToolCallingVerification(modelId: string): VerificationState {
  return getReasoningCapability(modelId)?.verification.tools ?? ADDITIONAL_TOOL_CALLING.get(modelId) ?? "unknown";
}
