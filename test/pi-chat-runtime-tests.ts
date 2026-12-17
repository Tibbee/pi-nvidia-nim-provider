// Optional installed-Pi serialization/stream parsing test. Fake auth and fetch only.
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { STATIC_MODEL_MAP } from "../models/registry";
import { handleBeforeProviderRequest } from "../index";

const root = process.env.PI_NODE_MODULES;
const ai = root
  ? await import(pathToFileURL(join(root, "@earendil-works/pi-ai/dist/compat.js")).href)
  : await import("@earendil-works/pi-ai/compat");
const originalFetch = globalThis.fetch;
const calls: any[] = [];
const fixture = [
  { choices: [{ index: 0, delta: { role: "assistant", reasoning_content: "Earlier thought." }, finish_reason: null }] },
  { choices: [{ index: 0, delta: { content: "4" }, finish_reason: null }] },
  { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
].map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join("") + "data: [DONE]\n\n";
try {
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    assert.equal(String(url), "https://integrate.api.nvidia.com/v1/chat/completions");
    calls.push(JSON.parse(String(init?.body)));
    return new Response(fixture, { headers: { "Content-Type": "text/event-stream" } });
  }) as typeof fetch;
  for (const [id, level, expectedKwargs] of [
    ["stepfun-ai/step-5-preview", "high", undefined],
    ["nvidia/nemotron-3.5-super-vl-120b-a12b", undefined, { enable_thinking: false }],
    ["nvidia/nemotron-3.5-super-vl-120b-a12b", "low", { enable_thinking: true, low_effort: true }],
    ["nvidia/nemotron-3.5-super-vl-120b-a12b", "high", { enable_thinking: true }],
  ] as const) {
    const model = { ...STATIC_MODEL_MAP.get(id)!, provider: "nvidia-nim", api: "openai-completions", baseUrl: "https://integrate.api.nvidia.com/v1" };
    const options = { apiKey: "dummy-test-key", reasoning: level, maxTokens: 128,
      onPayload: (payload: any) => handleBeforeProviderRequest({ payload }, { model: model as never }) ?? payload };
    const first = await ai.completeSimple(model, { messages: [{ role: "user", content: "2+2?", timestamp: 1 }] }, options);
    assert.equal(first.stopReason, "stop", first.errorMessage);
    assert.equal(first.content.find((b: any) => b.type === "thinking")?.thinking, "Earlier thought.");
    assert.equal(first.content.find((b: any) => b.type === "text")?.text, "4");
    assert.equal(calls.at(-1).reasoning_effort, id.startsWith("stepfun") ? "high" : undefined);
    assert.equal("reasoning_budget" in calls.at(-1), false);
    assert.deepEqual(calls.at(-1).chat_template_kwargs, expectedKwargs);
    const second = await ai.completeSimple(model, { messages: [first,
      { role: "user", content: [{ type: "text", text: "Describe" }, { type: "image", data: "AA==", mimeType: "image/png" }], timestamp: 2 },
    ] }, options);
    assert.equal(second.stopReason, "stop", second.errorMessage);
    const outgoing = calls.at(-1).messages;
    assert.equal(outgoing.find((m: any) => m.role === "assistant").reasoning_content, "Earlier thought.");
    assert.equal(outgoing.at(-1).content[1].type, "image_url", "vision parts survive the hook");
  }
  assert.equal(calls.length, 8);

  // New model contracts go through the installed serializer and our hook:
  // preserve each model's exact top-level efforts and Bolt's template toggle.
  for (const [id, level, expectedEffort, expectedKwargs] of [
    ...["low", "medium", "high", "xhigh", "max"].map(level =>
      ["minimaxai/minimax-m3.1-flash", level, level, undefined]),
    ["qwen/qwen4-35b-a3b", undefined, "none", undefined],
    ...["low", "high", "xhigh"].map(level =>
      ["qwen/qwen4-35b-a3b", level, level, undefined]),
    ...["low", "medium", "high"].map(level =>
      ["stepfun-ai/step-5-preview", level, level, undefined]),
    ...["low", "medium", "high", "max"].map(level =>
      ["moonshotai/kimi-k3.1-pro", level, level, undefined]),
    ...["minimal", "low", "medium", "high", "xhigh", "max"].map(level =>
      ["thinkingmachines/inkling-2-small", level, level, undefined]),
    ...["minimal", "low", "medium", "high", "xhigh", "max"].map(level =>
      ["thinkingmachines/inkling-2-mini", level, level, undefined]),
    ["nvidia/nemotron-3.5-bolt-e4b", undefined, undefined, { enable_thinking: false, preserve_thinking: true }],
    ["nvidia/nemotron-3.5-bolt-e4b", "high", undefined, { enable_thinking: true, preserve_thinking: true }],
  ] as any[]) {
    const model = { ...STATIC_MODEL_MAP.get(id)!, provider: "nvidia-nim", api: "openai-completions", baseUrl: "https://integrate.api.nvidia.com/v1" };
    const options = { apiKey: "dummy-test-key", reasoning: level, maxTokens: 1024,
      onPayload: (payload: any) => handleBeforeProviderRequest({ payload }, { model: model as never }) ?? payload };
    const context = { systemPrompt: "Synthetic integration test.",
      messages: [{ role: "user" as const, content: "2+2?", timestamp: 1 }],
      tools: [{ name: "record_number", description: "Synthetic test tool.",
        parameters: { type: "object", properties: { value: { type: "integer" } }, required: ["value"] } }] };
    const first = await ai.completeSimple(model, context, options);
    assert.equal(first.stopReason, "stop", first.errorMessage);
    const sent = calls.at(-1);
    assert.equal(sent.model, id, "public IDs work without a staging rewrite");
    assert.equal(sent.reasoning_effort, expectedEffort);
    assert.deepEqual(sent.chat_template_kwargs, expectedKwargs);
    assert.equal("reasoning_budget" in sent, false);
    assert.equal("temperature" in sent, false);
    assert.equal("top_p" in sent, false);
    assert.equal(sent.tools[0].function.name, "record_number");
    assert.equal(sent.messages[0].role, model.compat?.supportsDeveloperRole === false ? "system" : "developer");
    assert.equal(first.content.find((b: any) => b.type === "thinking")?.thinking, "Earlier thought.");

    const useImage = model.input.includes("image");
    const content = useImage
      ? [{ type: "text", text: "Describe" }, { type: "image", data: "AA==", mimeType: "image/png" }]
      : "Continue.";
    const second = await ai.completeSimple(model, { messages: [first,
      { role: "user", content, timestamp: 2 }], tools: context.tools }, options);
    assert.equal(second.stopReason, "stop", second.errorMessage);
    assert.equal(calls.at(-1).messages.find((m: any) => m.role === "assistant").reasoning_content, "Earlier thought.");
    if (useImage) assert.equal(calls.at(-1).messages.at(-1).content[1].type, "image_url");
  }

  // Exercise normal Pi dispatch with no caller cap: the raised model budgets
  // must reach the wire, while sampling remains omitted for server defaults.
  for (const [id, expectedLimit] of [
    ["stepfun-ai/step-5-preview", 131072],
    ["poolside/laguna-xs-2.1", 16384],
    ["minimaxai/minimax-m3.1-flash", 65536],
    ["nvidia/nemotron-3.5-bolt-e4b", 32768],
    ["qwen/qwen4-35b-a3b", 131072],
    ["moonshotai/kimi-k3.1-pro", 65536],
    ["thinkingmachines/inkling-2-small", 131072],
    ["thinkingmachines/inkling-2-mini", 131072],
  ] as const) {
    const model = { ...STATIC_MODEL_MAP.get(id)!, provider: "nvidia-nim", api: "openai-completions", baseUrl: "https://integrate.api.nvidia.com/v1" };
    const context = { messages: [{ role: "user" as const, content: "Reply OK.", timestamp: 1 }] };
    const options = { apiKey: "dummy-test-key", reasoning: id.startsWith("stepfun") || id.startsWith("qwen") ? "high" as const : undefined,
      onPayload: (payload: any) => handleBeforeProviderRequest({ payload }, { model: model as never }) ?? payload };
    const generated = await ai.completeSimple(model, context, options);
    assert.equal(generated.stopReason, "stop", generated.errorMessage);
    assert.equal(calls.at(-1).max_tokens, expectedLimit);
    for (const key of ["temperature", "top_p", "top_k", "frequency_penalty", "presence_penalty"]) {
      assert.equal(key in calls.at(-1), false, `${id}: ${key} remains unset`);
    }

    await ai.completeSimple(model, context, { ...options, maxTokens: 1024 });
    assert.equal(calls.at(-1).max_tokens, 1024, "explicit caller limits remain effective");

    await ai.completeSimple({ ...model, contextWindow: 8192 }, context, options);
    assert.ok(calls.at(-1).max_tokens > 0 && calls.at(-1).max_tokens < 4096,
      "Pi reduces the model allowance to leave room for prompt and context safety reserve");

    await ai.completeSimple(model, context, { ...options, maxTokens: 1024,
      temperature: 0.25, samplingParams: { top_p: 0.8 } });
    assert.equal(calls.at(-1).temperature, 0.25, "future caller sampling controls pass through");
    assert.equal(calls.at(-1).top_p, 0.8);
  }
  console.log("Pi chat runtime serialization and stream tests passed");
} finally {
  globalThis.fetch = originalFetch;
}
