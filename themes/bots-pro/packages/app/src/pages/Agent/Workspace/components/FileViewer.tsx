/**
 * FileViewer — single dispatch surface for rendering (and optionally editing)
 * a workspace file.
 *
 * It picks the right renderer by file type so both the workspace drawer and
 * the (future) chat file popups share one implementation:
 *
 *   - media (image / video / audio) -> ``MediaPreview``
 *   - documents (pdf / docx / xlsx) -> ``DocumentPreview``
 *   - markdown / html preview        -> ``FilePreview``
 *   - editable text in edit mode     -> ``CodeEditor`` (Monaco)
 *   - other text                     -> plain source (``<pre>``)
 *
 * Text content and edit state are owned by the parent so the toolbar save
 * button (in the drawer) stays in control; the viewer itself stays stateless
 * about persistence.
 */

import { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { AtSign, Copy, Quote } from "lucide-react";
import { message } from "@/utils/message";
import FilePreview, { getPreviewKind } from "./FilePreview";
import MediaPreview from "./MediaPreview";
import CodeEditor from "./CodeEditor";
import DocumentPreview from "./DocumentPreview";
import Model3DPreview from "./Model3DPreview";
import DocumentPreviewLoading from "../../../../components/DocumentPreviewLoading";
import { getMediaKind } from "../utils/mediaKind";
import { getModelKind } from "../utils/modelKind";
import {
  getDocKind,
  getEditableDocLanguage,
  isEditableDoc,
} from "../utils/docKind";
import { isProbablyText } from "../utils/fileKind";
import { getEditorLanguage } from "../utils/editorLanguage";
import {
  FileContextMenu,
  SelectionQuotePopover,
  normalizeWorkspaceMentionPath,
  useComposerBridgeOptional,
  useContextMenuState,
  type FileContextMenuItem,
} from "../../../../bots-theme/composer-bus";

const VIEWER_EMPTY_CLASS = "flex min-h-0 flex-1 items-center justify-center";

interface FileViewerProps {
  agentId?: string;
  path: string;
  /** Whether leading-slash paths come from the workspace UI. */
  fromWorkspace?: boolean;
  /** Authenticated blob URL for media/docs (storage browse uses this). */
  fetchUrl?: string;
  /** When true, text files render with the Monaco editor. */
  editMode: boolean;
  /** Current text content (for text/preview modes). */
  value: string;
  onChange: (value: string) => void;
  /** True while the parent is still fetching text content. */
  fileLoading?: boolean;
  /** Show rendered preview (markdown/code) vs raw source for text files. */
  previewMode?: boolean;
  /** Bump to reload media/document previews without unmounting. */
  refreshToken?: number;
}

export default function FileViewer({
  agentId,
  path,
  fromWorkspace = true,
  fetchUrl,
  editMode,
  value,
  onChange,
  fileLoading = false,
  previewMode = true,
  refreshToken = 0,
}: FileViewerProps) {
  const { t } = useTranslation();
  const composer = useComposerBridgeOptional();
  const selectableRef = useRef<HTMLDivElement | null>(null);
  const menu = useContextMenuState<{ selectedText: string }>();

  const relPath = useMemo(() => normalizeWorkspaceMentionPath(path), [path]);
  const editorLanguage = useMemo(() => getEditorLanguage(path), [path]);

  const mediaKind = getMediaKind(path);
  const docKind = getDocKind(path);
  const modelKind = getModelKind(path);
  const previewKind = getPreviewKind(path);
  const editableDoc = isEditableDoc(path);
  const showEditButton = isProbablyText(path) || editableDoc;
  const editingDoc = editMode && editableDoc;

  const openPreviewMenu = (e: React.MouseEvent) => {
    if (!composer || !relPath) return;
    const sel = window.getSelection();
    const selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : "";
    menu.openAt(e, { selectedText });
  };

  const contextMenuItems = useMemo<FileContextMenuItem[]>(() => {
    if (!composer || !relPath) return [];
    const selectedText = menu.target?.selectedText ?? "";
    const items: FileContextMenuItem[] = [];
    if (selectedText) {
      items.push(
        {
          key: "quote-selection",
          label: t(
            "botsTheme.contextMenu.quoteSelection",
            "引用选中内容到输入框",
          ),
          icon: <Quote className="size-3.5" />,
          onSelect: () => {
            composer.addQuote({
              text: selectedText,
              filePath: relPath,
              language: editorLanguage,
            });
          },
        },
        {
          key: "copy-selection",
          label: t("botsTheme.contextMenu.copySelection", "复制选中内容"),
          icon: <Copy className="size-3.5" />,
          onSelect: () => {
            void navigator.clipboard?.writeText(selectedText).then(
              () => message.success(t("common.copied", "已复制")),
              () => undefined,
            );
          },
        },
        {
          key: "quote-whole-file",
          label: t("botsTheme.contextMenu.quoteWholeFile", {
            path: relPath,
            defaultValue: "引用整个文件 (@{{path}})",
          }),
          icon: <AtSign className="size-3.5" />,
          dividerBefore: true,
          onSelect: () => {
            composer.addFiles([relPath]);
          },
        },
      );
    } else {
      items.push(
        {
          key: "quote-current-file",
          label: t("botsTheme.contextMenu.quoteCurrentFile", {
            path: relPath,
            defaultValue: "引用当前文件 (@{{path}})",
          }),
          icon: <AtSign className="size-3.5" />,
          onSelect: () => {
            composer.addFiles([relPath]);
          },
        },
        {
          key: "copy-path",
          label: t("botsTheme.contextMenu.copyRelativePath", "复制相对路径"),
          icon: <Copy className="size-3.5" />,
          onSelect: () => {
            void navigator.clipboard?.writeText(relPath).then(
              () => message.success(t("common.copied", "已复制")),
              () => undefined,
            );
          },
        },
      );
    }
    return items;
  }, [composer, editorLanguage, menu.target?.selectedText, relPath, t]);

  const contextMenuNode = (
    <FileContextMenu
      open={menu.open}
      x={menu.x}
      y={menu.y}
      items={contextMenuItems}
      onClose={menu.close}
    />
  );

  if (mediaKind) {
    return (
      <div
        className="flex min-h-0 w-full flex-1 flex-col"
        onContextMenu={openPreviewMenu}
      >
        <MediaPreview
          agentId={agentId}
          path={path}
          kind={mediaKind}
          refreshToken={refreshToken}
          fromWorkspace={fromWorkspace}
          fetchUrl={fetchUrl}
        />
        {contextMenuNode}
      </div>
    );
  }

  if (modelKind) {
    return (
      <div
        className="flex min-h-0 w-full flex-1 flex-col"
        onContextMenu={openPreviewMenu}
      >
        <Model3DPreview
          key={`${path}:${refreshToken}`}
          agentId={agentId}
          path={path}
          kind={modelKind}
          fromWorkspace={fromWorkspace}
          fetchUrl={fetchUrl}
        />
        {contextMenuNode}
      </div>
    );
  }

  if (docKind && !editingDoc) {
    return (
      <div
        ref={selectableRef}
        className="flex min-h-0 w-full flex-1 flex-col"
        onContextMenu={openPreviewMenu}
      >
        <DocumentPreview
          key={`${path}:${refreshToken}`}
          agentId={agentId}
          path={path}
          kind={docKind}
          fromWorkspace={fromWorkspace}
          fetchUrl={fetchUrl}
        />
        <SelectionQuotePopover
          containerRef={selectableRef}
          filePath={relPath}
          enabled={Boolean(composer && relPath)}
        />
        {contextMenuNode}
      </div>
    );
  }

  if (fileLoading) {
    return <DocumentPreviewLoading phase="file" />;
  }

  if (!showEditButton) {
    return (
      <div className={VIEWER_EMPTY_CLASS} onContextMenu={openPreviewMenu}>
        <p className="m-0 text-muted-foreground">
          {t("workspace.binaryHint", "该文件可能是二进制内容，请使用下载获取")}
        </p>
        {contextMenuNode}
      </div>
    );
  }

  if (editMode) {
    return (
      <CodeEditor
        path={path}
        value={value}
        onChange={onChange}
        language={
          editableDoc ? getEditableDocLanguage(path) ?? "markdown" : undefined
        }
      />
    );
  }

  if (value === "") {
    return (
      <div className={VIEWER_EMPTY_CLASS} onContextMenu={openPreviewMenu}>
        <p className="m-0 text-muted-foreground">
          {t("workspace.emptyFile", "文件为空")}
        </p>
        {contextMenuNode}
      </div>
    );
  }

  if (previewKind && previewMode) {
    return (
      <div
        ref={selectableRef}
        className={
          previewKind === "html"
            ? "flex min-h-0 w-full flex-1 flex-col"
            : "relative min-h-0 w-full flex-1"
        }
        onContextMenu={openPreviewMenu}
      >
        <FilePreview kind={previewKind} content={value} />
        {previewKind === "markdown" && (
          <SelectionQuotePopover
            containerRef={selectableRef}
            filePath={relPath}
            language="markdown"
            enabled={Boolean(composer && relPath)}
          />
        )}
        {contextMenuNode}
      </div>
    );
  }

  return (
    <div
      ref={selectableRef}
      className="relative flex h-full min-h-0 flex-1 flex-col"
      onContextMenu={openPreviewMenu}
    >
      <pre className="m-0 h-full min-h-0 flex-1 overflow-auto px-4 py-3.5 font-mono text-xs leading-[1.6] break-words whitespace-pre-wrap">
        {value}
      </pre>
      <SelectionQuotePopover
        containerRef={selectableRef}
        filePath={relPath}
        language={editorLanguage}
        enabled={Boolean(composer && relPath)}
      />
      {contextMenuNode}
    </div>
  );
}
