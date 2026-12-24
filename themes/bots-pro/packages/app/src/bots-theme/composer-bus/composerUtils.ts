import type { ComposerQuoteSnippet } from "../../pages/Chat/components/ChatInput";
import { insertSkillSlash as insertSkillSlashToken } from "../../pages/Chat/utils/skillSlash";

export const OCTOP_WORKSPACE_PATHS_MIME = "application/x-octop-workspace-paths";

/**
 * Normalize a workspace or artifact path into a clean relative mention path
 * (strips leading slashes, converts backslashes, removes empty segments).
 */
export function normalizeWorkspaceMentionPath(raw: string): string {
  const normalized = raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/{2,}/g, "/");
  if (!normalized || normalized === "." || normalized === "/") return "";
  return normalized;
}

export function normalizeUniqueWorkspacePaths(
  paths: readonly string[],
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of paths) {
    const clean = normalizeWorkspaceMentionPath(raw);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function serializeDraggedPaths(paths: readonly string[]): string {
  return JSON.stringify(normalizeUniqueWorkspacePaths(paths));
}

export function parseDraggedPaths(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeUniqueWorkspacePaths(
      parsed.filter((item): item is string => typeof item === "string"),
    );
  } catch {
    return [];
  }
}

export function hasWorkspacePathsDrag(
  dt: DataTransfer | null | undefined,
): boolean {
  if (!dt || !dt.types) return false;
  return Array.from(dt.types).includes(OCTOP_WORKSPACE_PATHS_MIME);
}

/**
 * Non-destructively insert `@rel/path` mentions into existing composer draft
 * text (either at the given cursor offset or at the end). Deduplicates any
 * `@path` that is already present in the draft.
 */
export function appendFileMentions(
  currentText: string,
  paths: readonly string[],
  cursorPos?: number | null,
): { nextText: string; cursor: number; added: string[] } {
  const normalized = normalizeUniqueWorkspacePaths(paths);
  if (normalized.length === 0) {
    return {
      nextText: currentText,
      cursor: cursorPos ?? currentText.length,
      added: [],
    };
  }

  const missing = normalized.filter((rel) => {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|\\s)@${escaped}(?=$|\\s|[,;:!?\\)\\]\\}])`);
    return !re.test(currentText);
  });

  if (missing.length === 0) {
    return {
      nextText: currentText,
      cursor: cursorPos ?? currentText.length,
      added: [],
    };
  }

  const tokens = missing.map((p) => `@${p}`).join(" ");
  const pos =
    typeof cursorPos === "number" &&
    cursorPos >= 0 &&
    cursorPos <= currentText.length
      ? cursorPos
      : currentText.length;

  const before = currentText.slice(0, pos);
  const after = currentText.slice(pos);
  const leadingSpace = before.length > 0 && !/\s$/.test(before) ? " " : "";
  const trailingSpace = after.length === 0 || !/^\s/.test(after) ? " " : "";
  const inserted = `${leadingSpace}${tokens}${trailingSpace}`;
  const nextText = `${before}${inserted}${after}`;
  const nextCursor = before.length + inserted.length;

  return { nextText, cursor: nextCursor, added: missing };
}

/**
 * Format a code or text quote snippet with optional normalized workspace path,
 * line range (L12 or L12-L28), and fenced code language.
 */
export function formatQuoteSnippetBlock(snippet: ComposerQuoteSnippet): string {
  const body = snippet.text.trim();
  if (!body) return "";
  const rel = snippet.filePath
    ? normalizeWorkspaceMentionPath(snippet.filePath)
    : "";
  const lineRef =
    snippet.startLine != null
      ? snippet.endLine != null && snippet.endLine !== snippet.startLine
        ? ` (L${snippet.startLine}-L${snippet.endLine})`
        : ` (L${snippet.startLine})`
      : "";
  const header = rel ? `> \`@${rel}\`${lineRef}\n` : "";
  const lang = snippet.language?.trim() ?? "";
  // Use a fence longer than any triple-backtick run inside the snippet.
  const backtickMatches = body.match(/`{3,}/g);
  const maxTicks = backtickMatches
    ? Math.max(...backtickMatches.map((m) => m.length))
    : 2;
  const fence = "`".repeat(Math.max(3, maxTicks + 1));
  return `${header}${fence}${lang}\n${body}\n${fence}\n`;
}

/**
 * Non-destructively append a quote snippet block to existing draft text.
 */
export function appendQuoteSnippet(
  currentText: string,
  snippet: ComposerQuoteSnippet,
): { nextText: string; inserted: boolean } {
  const block = formatQuoteSnippetBlock(snippet);
  if (!block) {
    return { nextText: currentText, inserted: false };
  }
  const prefix =
    currentText.length > 0
      ? currentText.endsWith("\n\n")
        ? currentText
        : currentText.endsWith("\n")
        ? `${currentText}\n`
        : `${currentText}\n\n`
      : "";
  return { nextText: `${prefix}${block}`, inserted: true };
}

/**
 * Non-destructively append plain reference text (e.g. a todo follow-up)
 * without clobbering existing composer draft text.
 */
export function appendPlainText(
  currentText: string,
  addition: string,
): { nextText: string; inserted: boolean } {
  const trimmed = addition.trim();
  if (!trimmed) {
    return { nextText: currentText, inserted: false };
  }
  const prefix =
    currentText.length > 0
      ? currentText.endsWith("\n")
        ? currentText
        : `${currentText}\n`
      : "";
  return { nextText: `${prefix}${trimmed} `, inserted: true };
}

/**
 * Non-destructively insert a `/skill-slug ` command into composer draft text.
 */
export function appendSkillSlash(currentText: string, slug: string): string {
  const clean = slug.trim().replace(/^\/+/, "");
  if (!clean) return currentText;
  return insertSkillSlashToken(currentText, { slug: clean });
}
