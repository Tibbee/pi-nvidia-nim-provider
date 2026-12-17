import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { getToolCallingVerification } from "../models/capabilities";
import { NIM_CLASSIFIER_MODELS } from "../models/classifier-models";
import { getNimImageCapability, NIM_IMAGE_MODELS } from "../models/image-models";
import { STATIC_MODELS } from "../models/registry";

const DEFAULT_OFFICIAL_PROVIDER = "@earendil-works/pi-ai/providers/nvidia";

type InputModality = "text" | "image";
const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
const CATALOGS = ["official", "extension"] as const;
const IMAGE_CAPABILITIES = ["vision", "generation", "editing", "layout"] as const;
const TOOL_CALLING_EVIDENCE = ["documented", "probe-verified", "unknown"] as const;
type ThinkingLevel = (typeof THINKING_LEVELS)[number];
type Catalog = (typeof CATALOGS)[number];
type ImageCapability = (typeof IMAGE_CAPABILITIES)[number];
type ToolCallingEvidence = (typeof TOOL_CALLING_EVIDENCE)[number];

export interface ComparableModel {
  id: string;
  type?: "chat" | "image" | "classifier";
  api?: string;
  provider?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  reasoning?: boolean;
  input?: InputModality[];
  output?: InputModality[];
  cost?: {
    input?: number;
    output?: number;
    cacheRead?: number;
    cacheWrite?: number;
  };
  contextWindow?: number;
  maxTokens?: number;
  reasoningBudget?: number;
  thinkingLevelMap?: Partial<Record<ThinkingLevel, string | null>>;
  compat?: Record<string, unknown>;
  exampleRequestExtra?: Record<string, unknown>;
}

const PARAMETER_FIELDS = [
  "headers",
  "reasoning",
  "input",
  "cost",
  "contextWindow",
  "maxTokens",
  "reasoningBudget",
  "thinkingLevelMap",
  "exampleRequestExtra",
] as const;

type ParameterField = (typeof PARAMETER_FIELDS)[number];

interface CompatDifference {
  officialOnly: Record<string, unknown>;
  extensionOnly: Record<string, unknown>;
  changed: Record<string, { official: unknown; extension: unknown }>;
}

interface ModelDifference {
  parameters: Partial<
    Record<ParameterField, { official: unknown; extension: unknown }>
  >;
  compat: CompatDifference;
}

interface SharedModelComparison {
  id: string;
  officialParameters: Partial<Record<ParameterField, unknown>>;
  extensionParameters: Partial<Record<ParameterField, unknown>>;
  parameterDifferences: ModelDifference["parameters"];
  officialCompat: Record<string, unknown>;
  extensionCompat: Record<string, unknown>;
  compatDifferences: CompatDifference;
}

interface CapabilityFilters {
  catalog?: Catalog;
  model?: string;
  thinking?: ThinkingLevel;
  image?: ImageCapability;
  tools?: ToolCallingEvidence;
}

interface ModelCapabilities {
  id: string;
  provider: string;
  catalog: Catalog;
  type: NonNullable<ComparableModel["type"]>;
  thinkingLevels: ThinkingLevel[];
  thinkingLevelMap?: ComparableModel["thinkingLevelMap"];
  imageCapabilities: ImageCapability[];
  generationVerifiedAt?: string;
  /** Hosted NIM evidence for this model ID, independent of Pi's serializer. */
  toolCalling: ToolCallingEvidence | null;
}

export interface ProviderComparisonReport {
  officialProviderId: string;
  extensionProviderId: string;
  officialProviderSource: string;
  counts: {
    official: number;
    extension: number;
    shared: number;
    officialOnly: number;
    extensionOnly: number;
    differingShared: number;
  };
  sharedModelIds: string[];
  officialOnlyModels: string[];
  extensionOnlyModels: string[];
  sharedModels: SharedModelComparison[];
  capabilities: { filters: CapabilityFilters; rows: ModelCapabilities[] };
}

interface NvidiaProviderModule {
  nvidiaProvider?: () => {
    id: string;
    getModels: () => readonly ComparableModel[];
    getAllModels?: () => readonly { id: string; type?: string }[];
  };
}

function hasOwn(value: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function stableStringify(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }

  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(",")}}`;
}

function indexById(models: readonly ComparableModel[]): Map<string, ComparableModel> {
  const indexed = new Map<string, ComparableModel>();
  for (const model of models) {
    if (indexed.has(model.id)) {
      throw new Error(`Duplicate model ID in comparison input: ${model.id}`);
    }
    indexed.set(model.id, model);
  }
  return indexed;
}

function selectParameters(model: ComparableModel) {
  return Object.fromEntries(
    PARAMETER_FIELDS
      .filter((field) => hasOwn(model, field))
      .map((field) => [field, model[field as keyof ComparableModel]]),
  ) as Partial<Record<ParameterField, unknown>>;
}

function compareParameters(
  official: ComparableModel,
  extension: ComparableModel,
): ModelDifference["parameters"] {
  const differences: ModelDifference["parameters"] = {};

  for (const field of PARAMETER_FIELDS) {
    const officialValue = official[field as keyof ComparableModel];
    const extensionValue = extension[field as keyof ComparableModel];
    if (stableStringify(officialValue) !== stableStringify(extensionValue)) {
      differences[field] = { official: officialValue, extension: extensionValue };
    }
  }

  return differences;
}

function compareCompat(
  official: ComparableModel,
  extension: ComparableModel,
): CompatDifference {
  const officialCompat = official.compat ?? {};
  const extensionCompat = extension.compat ?? {};
  const keys = Array.from(
    new Set([...Object.keys(officialCompat), ...Object.keys(extensionCompat)]),
  ).sort();

  const officialOnly: Record<string, unknown> = {};
  const extensionOnly: Record<string, unknown> = {};
  const changed: Record<string, { official: unknown; extension: unknown }> = {};

  for (const key of keys) {
    const officialHasField = hasOwn(officialCompat, key);
    const extensionHasField = hasOwn(extensionCompat, key);
    if (officialHasField && !extensionHasField) {
      officialOnly[key] = officialCompat[key];
    } else if (!officialHasField && extensionHasField) {
      extensionOnly[key] = extensionCompat[key];
    } else if (
      stableStringify(officialCompat[key]) !== stableStringify(extensionCompat[key])
    ) {
      changed[key] = {
        official: officialCompat[key],
        extension: extensionCompat[key],
      };
    }
  }

  return { officialOnly, extensionOnly, changed };
}

function hasDifferences(model: SharedModelComparison): boolean {
  return (
    Object.keys(model.parameterDifferences).length > 0 ||
    Object.keys(model.compatDifferences.officialOnly).length > 0 ||
    Object.keys(model.compatDifferences.extensionOnly).length > 0 ||
    Object.keys(model.compatDifferences.changed).length > 0
  );
}

function describeCapabilities(model: ComparableModel, provider: string, catalog: Catalog): ModelCapabilities {
  if (model.type === "classifier") {
    return {
      id: model.id, provider, catalog, type: "classifier", thinkingLevels: [],
      imageCapabilities: model.input?.includes("image") ? ["vision"] : [],
      toolCalling: null,
    };
  }
  if (model.type === "image") {
    const capability = catalog === "extension" ? getNimImageCapability(model.id) : undefined;
    const imageCapabilities: ImageCapability[] = [];
    if (model.output?.includes("image")) {
      imageCapabilities.push("generation");
      if (model.input?.includes("image")) imageCapabilities.push("editing");
    }
    if (capability?.promptLayout) imageCapabilities.push("layout");
    return {
      id: model.id, provider, catalog, type: "image", thinkingLevels: [], imageCapabilities,
      generationVerifiedAt: capability?.evidence.generationVerifiedAt,
      toolCalling: null,
    };
  }

  // Match Pi's supported levels. A partial map leaves off through high at
  // their defaults, while xhigh and max require an explicit mapping.
  const thinkingLevels: ThinkingLevel[] = model.reasoning ? THINKING_LEVELS.filter((level) => {
    const mapped = model.thinkingLevelMap?.[level];
    return level === "xhigh" || level === "max" ? typeof mapped === "string" : mapped !== null;
  }) : ["off"];
  const evidence = getToolCallingVerification(model.id);
  return {
    id: model.id, provider, catalog, type: "chat", thinkingLevels,
    thinkingLevelMap: model.thinkingLevelMap,
    imageCapabilities: model.input?.includes("image") ? ["vision"] : [],
    toolCalling: evidence === "probe-passed" ? "probe-verified" : evidence === "documented" ? "documented" : "unknown",
  };
}

function matchesCapabilityFilters(row: ModelCapabilities, filters: CapabilityFilters): boolean {
  return (
    (!filters.catalog || row.catalog === filters.catalog) &&
    (!filters.model || row.id.toLowerCase().includes(filters.model.toLowerCase())) &&
    (!filters.thinking || row.thinkingLevels.includes(filters.thinking)) &&
    (!filters.image || row.imageCapabilities.includes(filters.image)) &&
    (!filters.tools || row.toolCalling === filters.tools)
  );
}

export function compareOfficialWithExtension(
  officialModels: readonly ComparableModel[],
  extensionModels: readonly ComparableModel[],
  options: {
    officialProviderId?: string;
    extensionProviderId?: string;
    officialProviderSource?: string;
    capabilityFilters?: CapabilityFilters;
  } = {},
): ProviderComparisonReport {
  const officialProviderId = options.officialProviderId ?? "nvidia";
  const extensionProviderId = options.extensionProviderId ?? "nvidia-nim";
  const officialById = indexById(officialModels.filter((model) => (model.type ?? "chat") === "chat"));
  const extensionById = indexById(extensionModels.filter((model) => (model.type ?? "chat") === "chat"));
  const officialIds = Array.from(officialById.keys()).sort();
  const extensionIds = Array.from(extensionById.keys()).sort();
  const sharedModelIds = officialIds.filter((id) => extensionById.has(id));
  const officialOnlyModels = officialIds.filter((id) => !extensionById.has(id));
  const extensionOnlyModels = extensionIds.filter((id) => !officialById.has(id));

  const sharedModels = sharedModelIds.map((id) => {
    const official = officialById.get(id)!;
    const extension = extensionById.get(id)!;
    return {
      id,
      officialParameters: selectParameters(official),
      extensionParameters: selectParameters(extension),
      parameterDifferences: compareParameters(official, extension),
      officialCompat: { ...(official.compat ?? {}) },
      extensionCompat: { ...(extension.compat ?? {}) },
      compatDifferences: compareCompat(official, extension),
    };
  });

  const differingShared = sharedModels.filter(hasDifferences).length;
  const filters = options.capabilityFilters ?? {};
  const rows = [
    ...officialModels.map((model) => describeCapabilities(model, officialProviderId, "official")),
    ...extensionModels.map((model) => describeCapabilities(model, extensionProviderId, "extension")),
  ].filter((row) => matchesCapabilityFilters(row, filters))
    .sort((a, b) => a.id.localeCompare(b.id) || a.provider.localeCompare(b.provider));

  return {
    officialProviderId,
    extensionProviderId,
    officialProviderSource:
      options.officialProviderSource ?? DEFAULT_OFFICIAL_PROVIDER,
    counts: {
      official: officialById.size,
      extension: extensionById.size,
      shared: sharedModelIds.length,
      officialOnly: officialOnlyModels.length,
      extensionOnly: extensionOnlyModels.length,
      differingShared,
    },
    sharedModelIds,
    officialOnlyModels,
    extensionOnlyModels,
    sharedModels,
    capabilities: { filters, rows },
  };
}

function markdownCell(value: unknown): string {
  if (value === undefined) return "-";
  if (typeof value === "string") return `\`${value.replace(/`/g, "\\`")}\``;
  return `\`${JSON.stringify(value).replace(/`/g, "\\`")}\``;
}

function listItems(items: readonly string[]): string[] {
  return items.length > 0 ? items.map((item) => `- \`${item}\``) : ["- None"];
}

function capabilityTable({ filters, rows }: ProviderComparisonReport["capabilities"]): string[] {
  const lines = [
    "Exact Pi-visible thinking levels. A value in parentheses is an explicit Pi mapping.",
    "Vision is chat image input. Dates are recorded hosted generation probes.",
    "Tool calling reflects recorded hosted NIM evidence for the model ID.",
    "",
  ];
  const filterLabels = Object.entries(filters).filter(([, value]) => value !== undefined)
    .map(([key, value]) => markdownCell(`${key}=${value}`));
  if (filterLabels.length) lines.push(`Filters: ${filterLabels.join(", ")}`, "");
  if (!rows.length) return [...lines, "No models match these filters."];

  lines.push(
    "| Model | Provider | Type | Pi thinking levels | Image capabilities | Tool calling |",
    "|---|---|---|---|---|---|",
  );
  for (const row of rows) {
    const levels = row.thinkingLevels.map((level) => {
      const value = row.thinkingLevelMap?.[level];
      return value && value !== level ? `${level} (${value})` : level;
    });
    const image = row.imageCapabilities.map((capability) => capability === "generation" && row.generationVerifiedAt
      ? `generation (${row.generationVerifiedAt})`
      : capability);
    lines.push(`| ${markdownCell(row.id)} | ${markdownCell(row.provider)} | ${row.type} | ${levels.join(", ") || "—"} | ${image.join(", ") || "—"} | ${row.toolCalling ?? "n/a"} |`);
  }
  return lines;
}

export function comparisonToMarkdown(report: ProviderComparisonReport, capabilitiesOnly = false): string {
  if (capabilitiesOnly) return ["# Pi NVIDIA model capabilities", "", ...capabilityTable(report.capabilities), ""].join("\n");

  const lines = [
    "# Pi NVIDIA provider comparison",
    "",
    `Official provider: \`${report.officialProviderId}\` (${report.officialProviderSource})`,
    `Extension provider: \`${report.extensionProviderId}\``,
    "",
    "## Counts",
    "",
    "| Official | Extension | Shared | Official-only | Extension-only | Shared with differences |",
    "|---:|---:|---:|---:|---:|---:|",
    `| ${report.counts.official} | ${report.counts.extension} | ${report.counts.shared} | ${report.counts.officialOnly} | ${report.counts.extensionOnly} | ${report.counts.differingShared} |`,
    "",
    "## Model capabilities",
    "",
    ...capabilityTable(report.capabilities),
    "",
    "## Official-only models",
    "",
    ...listItems(report.officialOnlyModels),
    "",
    "## Extension-only models",
    "",
    ...listItems(report.extensionOnlyModels),
    "",
    "## Shared model parameters",
    "",
    "| Model | Reasoning | Input | Context | Max output | Reasoning budget | Thinking levels |",
    "|---|---|---|---:|---:|---:|---|",
  ];

  for (const model of report.sharedModels) {
    lines.push(
      ["|",
        `\`${model.id}\``,
        markdownCell(model.officialParameters.reasoning),
        markdownCell(model.officialParameters.input),
        markdownCell(model.officialParameters.contextWindow),
        markdownCell(model.officialParameters.maxTokens),
        markdownCell(model.officialParameters.reasoningBudget),
        markdownCell(model.officialParameters.thinkingLevelMap),
        "|",
      ].join(" "),
    );
  }

  lines.push(
    "",
    "## Shared model compatibility",
    "",
    "| Model | Official compat | Extension compat |",
    "|---|---|---|",
  );
  for (const model of report.sharedModels) {
    lines.push(
      ["|",
        `\`${model.id}\``,
        markdownCell(model.officialCompat),
        markdownCell(model.extensionCompat),
        "|",
      ].join(" "),
    );
  }

  lines.push("", "## Parameter differences", "");
  let differenceCount = 0;
  for (const model of report.sharedModels) {
    for (const [field, difference] of Object.entries(model.parameterDifferences)) {
      differenceCount += 1;
      lines.push(
        `### \`${model.id}\` - \`${field}\``,
        "",
        `- Official: ${markdownCell(difference.official)}`,
        `- Extension: ${markdownCell(difference.extension)}`,
        "",
      );
    }
  }
  if (differenceCount === 0) {
    lines.push("- None", "");
  }

  lines.push("## Compatibility differences", "");
  let compatDifferenceCount = 0;
  for (const model of report.sharedModels) {
    const { officialOnly, extensionOnly, changed } = model.compatDifferences;
    for (const [field, value] of Object.entries(officialOnly)) {
      compatDifferenceCount += 1;
      lines.push(
        `- \`${model.id}\` - \`${field}\`: official-only ${markdownCell(value)}`,
      );
    }
    for (const [field, value] of Object.entries(extensionOnly)) {
      compatDifferenceCount += 1;
      lines.push(
        `- \`${model.id}\` - \`${field}\`: extension-only ${markdownCell(value)}`,
      );
    }
    for (const [field, value] of Object.entries(changed)) {
      compatDifferenceCount += 1;
      lines.push(
        `- \`${model.id}\` - \`${field}\`: official ${markdownCell(value.official)}; extension ${markdownCell(value.extension)}`,
      );
    }
  }
  if (compatDifferenceCount === 0) {
    lines.push("- None");
  }

  return `${lines.join("\n")}\n`;
}

function findOfficialProviderSource(): string {
  const configured =
    process.env.PI_AI_NVIDIA_PROVIDER ?? process.env.PI_NVIDIA_PROVIDER;
  if (configured) return configured;

  const moduleRelativePath = "@earendil-works/pi-ai/dist/providers/nvidia.js";
  const roots = [
    process.env.PI_NODE_MODULES,
    process.env.PI_PACKAGE_DIR,
    process.env.PI_CODING_AGENT_DIR,
    process.env.PI_CODING_AGENT_DIR
      ? path.join(path.dirname(process.env.PI_CODING_AGENT_DIR), "node_modules")
      : undefined,
    process.env.PI_CODING_AGENT_DIR
      ? path.join(path.dirname(path.dirname(process.env.PI_CODING_AGENT_DIR)), "node_modules")
      : undefined,
    path.join(process.cwd(), "node_modules"),
  ].filter((root): root is string => Boolean(root));

  for (const root of roots) {
    const candidate = path.join(root, moduleRelativePath);
    if (fs.existsSync(candidate)) return pathToFileURL(candidate).href;
  }

  return DEFAULT_OFFICIAL_PROVIDER;
}

async function loadOfficialProvider(
  providerSource: string,
): Promise<{ providerId: string; models: ComparableModel[] }> {
  let module: NvidiaProviderModule;
  try {
    module = (await import(providerSource)) as NvidiaProviderModule;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not import official NVIDIA provider from "${providerSource}": ${detail}\n` +
        `Install the Pi peer dependencies or pass --provider=<absolute file URL>.`,
      { cause: error },
    );
  }

  if (!module.nvidiaProvider) {
    throw new Error(
      `Official provider module "${providerSource}" does not export nvidiaProvider().`,
    );
  }

  const provider = module.nvidiaProvider();
  const imageModels = provider.getAllModels?.().filter(
    (model): model is ComparableModel & { type: "image" } => model.type === "image",
  ) ?? [];
  return {
    providerId: provider.id,
    models: [...provider.getModels(), ...imageModels],
  };
}

function writeText(outputPath: string, content: string): void {
  fs.mkdirSync(path.dirname(path.resolve(outputPath)), { recursive: true });
  fs.writeFileSync(outputPath, content, "utf8");
}

function enumOption<T extends string>(name: string, value: string | undefined, choices: readonly T[]): T | undefined {
  if (value === undefined) return undefined;
  const choice = choices.find((candidate) => candidate === value);
  if (!choice) throw new Error(`--${name} must be one of ${choices.join(", ")}.`);
  return choice;
}

export async function runComparison(args = process.argv.slice(2)): Promise<ProviderComparisonReport> {
  const { values } = parseArgs({ args, options: {
    provider: { type: "string" }, "pi-provider": { type: "string" },
    "json-output": { type: "string" }, output: { type: "string" },
    "markdown-output": { type: "string" }, markdown: { type: "string" },
    "capabilities-only": { type: "boolean" },
    catalog: { type: "string" }, model: { type: "string" }, thinking: { type: "string" },
    image: { type: "string" }, tools: { type: "string" },
  } });
  const providerSource = values.provider ?? values["pi-provider"] ?? findOfficialProviderSource();
  const jsonOutput = values["json-output"] ?? values.output;
  const markdownOutput = values["markdown-output"] ?? values.markdown;
  const capabilitiesOnly = values["capabilities-only"] ?? false;
  const capabilityFilters: CapabilityFilters = {
    catalog: enumOption("catalog", values.catalog, CATALOGS),
    model: values.model?.trim() || undefined,
    thinking: enumOption("thinking", values.thinking, THINKING_LEVELS),
    image: enumOption("image", values.image, IMAGE_CAPABILITIES),
    tools: enumOption("tools", values.tools, TOOL_CALLING_EVIDENCE),
  };

  const official = await loadOfficialProvider(providerSource);
  const report = compareOfficialWithExtension(official.models, [...STATIC_MODELS, ...NIM_IMAGE_MODELS, ...NIM_CLASSIFIER_MODELS], {
    officialProviderId: official.providerId,
    officialProviderSource: providerSource,
    capabilityFilters,
  });

  if (jsonOutput) {
    const { officialProviderId, extensionProviderId, officialProviderSource, capabilities } = report;
    const output = capabilitiesOnly ? { officialProviderId, extensionProviderId, officialProviderSource, capabilities } : report;
    writeText(jsonOutput, `${JSON.stringify(output, null, 2)}\n`);
  }
  if (markdownOutput) {
    writeText(markdownOutput, comparisonToMarkdown(report, capabilitiesOnly));
  }
  if (!jsonOutput && !markdownOutput) {
    process.stdout.write(comparisonToMarkdown(report, capabilitiesOnly));
  }

  return report;
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution && process.argv.includes("--help")) {
  process.stdout.write([
    "Usage: npm run compare:pi -- [options]",
    "  --provider=<module or file URL>  Built-in NVIDIA provider module",
    "  --json-output=<path>            Write JSON",
    "  --markdown-output=<path>        Write Markdown (the default on stdout)",
    "  --capabilities-only             Omit the chat comparison and diffs",
    "",
    "Filters apply to the capability table and can be combined:",
    `  --catalog=${CATALOGS.join("|")}`,
    "  --model=<substring>",
    `  --thinking=${THINKING_LEVELS.join("|")}`,
    `  --image=${IMAGE_CAPABILITIES.join("|")}`,
    `  --tools=${TOOL_CALLING_EVIDENCE.join("|")}`,
    "",
  ].join("\n"));
} else if (isDirectExecution) {
  runComparison().catch((error) => {
    console.error("Fatal error:", error);
    process.exitCode = 1;
  });
}
