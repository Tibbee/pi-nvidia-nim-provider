import assert from "node:assert/strict";
import { handleBeforeProviderRequest } from "../index";

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function run(provider: string, payload: Record<string, unknown>) {
  const result = handleBeforeProviderRequest(
    { payload: deepClone(payload) },
    { model: { provider } as any },
  );
  return result ? deepClone(result as Record<string, unknown>) : undefined;
}

const cases = [
  {
    name: "retired kimi model is not transformed",
    provider: "nvidia-nim",
    payload: { model: "moonshotai/kimi-k3", reasoning_effort: "high" },
    expected: undefined,
  },
  {
    name: "step 5 always-on reasoning uses server defaults and preserves image content",
    provider: "nvidia-nim",
    payload: { model: "stepfun-ai/step-5-preview", messages: [{ role: "user", content: [{ type: "text", text: "describe" }, { type: "image_url", image_url: { url: "data:image/png;base64,test" } }] }] },
    expected: { model: "stepfun-ai/step-5-preview", messages: [{ role: "user", content: [{ type: "text", text: "describe" }, { type: "image_url", image_url: { url: "data:image/png;base64,test" } }] }], max_tokens: 131072 },
  },
  ...["none", "low", "high"].map(effort => ({
    name: `nemotron 3.5 super VL ${effort} uses kwargs without an invented budget`,
    provider: "nvidia-nim",
    payload: { model: "nvidia/nemotron-3.5-super-vl-120b-a12b", reasoning_effort: effort, messages: [{ role: "user", content: "hello" }] },
    expected: { model: "nvidia/nemotron-3.5-super-vl-120b-a12b", messages: [{ role: "user", content: "hello" }], chat_template_kwargs: { enable_thinking: effort !== "none", ...(effort === "low" ? { low_effort: true } : {}) }, max_tokens: 131072 },
  })),
  ...["low", "medium", "high", "xhigh", "max"].map(effort => ({
    name: `MiniMax M3.1 Flash preserves top-level ${effort}`,
    provider: "nvidia-nim",
    payload: { model: "minimaxai/minimax-m3.1-flash", reasoning_effort: effort, messages: [{ role: "user", content: "hello" }] },
    expected: { model: "minimaxai/minimax-m3.1-flash", reasoning_effort: effort, messages: [{ role: "user", content: "hello" }], max_tokens: 65536 },
  })),
  ...["low", "medium", "high"].map(effort => ({
    name: `Mistral Large 4 preserves top-level ${effort}`,
    provider: "nvidia-nim",
    payload: { model: "mistralai/mistral-large-4-1t-a52b", reasoning_effort: effort, messages: [{ role: "user", content: "hello" }] },
    expected: { model: "mistralai/mistral-large-4-1t-a52b", reasoning_effort: effort, messages: [{ role: "user", content: "hello" }], max_tokens: 131072 },
  })),
  {
    name: "Mistral Large 4 without an effort only backfills max_tokens",
    provider: "nvidia-nim",
    payload: { model: "mistralai/mistral-large-4-1t-a52b", messages: [{ role: "user", content: "hello" }] },
    expected: { model: "mistralai/mistral-large-4-1t-a52b", messages: [{ role: "user", content: "hello" }], max_tokens: 131072 },
  },
  ...[false, true].map(enabled => ({
    name: `Bolt keeps native thinking ${enabled} and has no inherited reasoning budget`,
    provider: "nvidia-nim",
    payload: { model: "nvidia/nemotron-3.5-bolt-e4b", chat_template_kwargs: { enable_thinking: enabled, preserve_thinking: true }, messages: [{ role: "user", content: "hello" }] },
    expected: { model: "nvidia/nemotron-3.5-bolt-e4b", chat_template_kwargs: { enable_thinking: enabled, preserve_thinking: true }, messages: [{ role: "user", content: "hello" }], max_tokens: 32768 },
  })),
  {
    name: "nemotron 3 super maps low effort and budget",
    provider: "nvidia-nim",
    payload: {
      model: "nvidia/nemotron-3-super-120b-a12b",
      reasoning_effort: "low",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "nvidia/nemotron-3-super-120b-a12b",
      messages: [{ role: "user", content: "hello" }],
      chat_template_kwargs: { enable_thinking: true, low_effort: true },
      reasoning_budget: 32768,
      max_tokens: 32768,
    },
  },
  {
    name: "gpt-oss-20b injects max_tokens",
    provider: "nvidia-nim",
    payload: {
      model: "openai/gpt-oss-20b",
      reasoning_effort: "low",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "openai/gpt-oss-20b",
      reasoning_effort: "low",
      messages: [{ role: "user", content: "hello" }],
      max_tokens: 4096,
    },
  },
  {
    name: "laguna xs 2.1 uses chat-template thinking",
    provider: "nvidia-nim",
    payload: {
      model: "poolside/laguna-xs-2.1",
      chat_template_kwargs: { enable_thinking: true, preserve_thinking: true },
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "poolside/laguna-xs-2.1",
      chat_template_kwargs: { enable_thinking: true, preserve_thinking: true },
      messages: [{ role: "user", content: "hello" }],
      max_tokens: 16384,
    },
  },
  {
    name: "deepseek-v4.1-flash rewrites thinking + effort into chat_template_kwargs",
    provider: "nvidia-nim",
    payload: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      thinking: { type: "enabled" },
      reasoning_effort: "high",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      messages: [{ role: "user", content: "hello" }],
      chat_template_kwargs: {
        thinking: true,
        reasoning_effort: "high",
      },
      max_tokens: 262144,
    },
  },
  {
    name: "deepseek-v4.1-flash disables thinking boolean-only",
    provider: "nvidia-nim",
    payload: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      thinking: { type: "disabled" },
      reasoning_effort: "none",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      messages: [{ role: "user", content: "hello" }],
      chat_template_kwargs: {
        thinking: false,
      },
      max_tokens: 262144,
    },
  },
  {
    name: "deepseek-v4.1-flash keeps image content parts intact",
    provider: "nvidia-nim",
    payload: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "describe this" },
            { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
          ],
        },
      ],
    },
    expected: {
      model: "deepseek-ai/deepseek-v4.1-flash",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "describe this" },
            { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
          ],
        },
      ],
      max_tokens: 262144,
    },
  },
  {
    name: "non-NIM models are untouched",
    provider: "openrouter",
    payload: {
      model: "openai/gpt-4o",
      thinking: { type: "enabled" },
      reasoning_effort: "high",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: undefined,
  },
  {
    name: "known NIM model is untouched for another provider",
    provider: "openrouter",
    payload: {
      model: "moonshotai/kimi-k3",
      thinking: { type: "enabled" },
      messages: [{ role: "user", content: "hello" }],
    },
    expected: undefined,
  },
  {
    name: "glm-5.3-flash keeps reasoning_effort top-level and adds clear_thinking",
    provider: "nvidia-nim",
    payload: {
      model: "z-ai/glm-5.3-flash",
      reasoning_effort: "high",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "z-ai/glm-5.3-flash",
      messages: [{ role: "user", content: "hello" }],
      reasoning_effort: "high",
      chat_template_kwargs: { clear_thinking: true },
      max_tokens: 131072,
    },
  },
  {
    name: "glm-5.3-flash with thinking enabled adds clear_thinking",
    provider: "nvidia-nim",
    payload: {
      model: "z-ai/glm-5.3-flash",
      thinking: { type: "enabled" },
      reasoning_effort: "max",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "z-ai/glm-5.3-flash",
      messages: [{ role: "user", content: "hello" }],
      thinking: { type: "enabled" },
      reasoning_effort: "max",
      chat_template_kwargs: { clear_thinking: true },
      max_tokens: 131072,
    },
  },
  {
    name: "glm-5.3-flash without a thinking level only backfills max_tokens",
    provider: "nvidia-nim",
    payload: {
      model: "z-ai/glm-5.3-flash",
      messages: [{ role: "user", content: "hello" }],
    },
    expected: {
      model: "z-ai/glm-5.3-flash",
      messages: [{ role: "user", content: "hello" }],
      max_tokens: 131072,
    },
  },
] as const;

for (const testCase of cases) {
  const actual = run(testCase.provider, testCase.payload as Record<string, unknown>);
  assert.deepEqual(actual, testCase.expected, testCase.name);
}

console.log("before_provider_request snapshots passed");
