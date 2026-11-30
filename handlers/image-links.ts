import { isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { getCapabilities, hyperlink, Text } from "@earendil-works/pi-tui";
import { NIM_IMAGE_TOOL_NAME, type NimImageToolDetails } from "./image-tool";

const SAVED_IMAGE_ENTRY = "nvidia-nim-saved-images";

export function registerSavedImageLinks(pi: ExtensionAPI): void {
  // Custom entries are displayed and replayed by the TUI without entering model context.
  pi.registerEntryRenderer<string[]>(SAVED_IMAGE_ENTRY, (entry, _options, theme) => {
    if (!Array.isArray(entry.data)) return;
    const paths = entry.data.filter((path) => typeof path === "string" && isAbsolute(path));
    if (!paths.length) return;

    const links = paths.map((path) => {
      const label = path.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ");
      if (!getCapabilities().hyperlinks) return label;
      return hyperlink(theme.fg("accent", label), pathToFileURL(path).href);
    });
    return new Text(links.map((link) => `Saved image: ${link}`).join("\n"), 0, 0);
  });

  // Nested calls, including codemode calls, emit the same tool_result event.
  pi.on("tool_result", (event, ctx) => {
    if (event.toolName !== NIM_IMAGE_TOOL_NAME || ctx.mode !== "tui" || !ctx.hasUI) return;
    const savedPaths = (event.details as NimImageToolDetails | undefined)?.savedPaths;
    if (savedPaths?.length) pi.appendEntry(SAVED_IMAGE_ENTRY, savedPaths);
  });
}
