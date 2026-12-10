import type { ProviderClassifier } from "@earendil-works/pi-ai";

let classifySystemOne: ProviderClassifier["classify"] | undefined;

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
        let request = payload;
        if (typeof payload === "object" && payload !== null && "state" in payload && typeof payload.state !== "string") {
          request = { ...payload, state: JSON.stringify(payload.state) };
        }
        const replacement = await options?.onPayload?.(request, requestModel);
        return replacement === undefined ? request : replacement;
      },
    });
  },
};
