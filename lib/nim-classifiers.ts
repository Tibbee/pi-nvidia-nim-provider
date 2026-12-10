import type { ProviderClassifier } from "@earendil-works/pi-ai";

let classifySystemOne: ProviderClassifier["classify"] | undefined;

function serializeState(payload: unknown): unknown {
  if (typeof payload === "object" && payload !== null && "state" in payload && typeof payload.state !== "string") {
    return { ...payload, state: JSON.stringify(payload.state) };
  }
  return payload;
}

export const nimClassifiers: ProviderClassifier = {
  async classify(model, context, options) {
    if (!classifySystemOne) {
      const { builtinProviders } = await import("@earendil-works/pi-ai/providers/all");
      classifySystemOne ??= builtinProviders().find((provider) => provider.id === "typesafe")?.classify;
      if (!classifySystemOne) throw new Error("Pi's System One classifier is unavailable");
    }

    return classifySystemOne(model, context, {
      ...options,
      async onPayload(payload, requestModel) {
        // NVIDIA's /systemone route requires text state. Pi's context stays typed as JSON.
        const request = serializeState(payload);
        if (!options?.onPayload) return request;
        const replacement = await options.onPayload(request, requestModel);
        // The hook can mutate the request in place or return a replacement.
        return serializeState(replacement === undefined ? request : replacement);
      },
    });
  },
};
