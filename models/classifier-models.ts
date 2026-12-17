import type { ClassifierModel } from "@earendil-works/pi-ai";

/** NVIDIA's hosted Decider preview accepts text state.
 * https://build.nvidia.com/perplexity-ai/pplx-decider-v1-3/apireference
 */
export const NIM_DECIDER_MODEL = {
  id: "perplexity-ai/pplx-decider-v1.3",
  name: "Perplexity Decider v1.3",
  type: "classifier",
  api: "typesafe-system-one",
  input: ["text"],
  // Pi needs a catalog value. NVIDIA has not published the hosted context limit.
  contextWindow: 8192,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
} satisfies Omit<ClassifierModel<"typesafe-system-one">, "provider" | "baseUrl">;

/** https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/modelcard */
export const NIM_DECISION_MODEL = {
  ...NIM_DECIDER_MODEL,
  id: "nvidia/nemotron-3.5-decision-8b",
  name: "Nemotron 3.5 Decision 8B",
  contextWindow: 131072,
};

export const NIM_CLASSIFIER_MODELS = [NIM_DECIDER_MODEL, NIM_DECISION_MODEL];
