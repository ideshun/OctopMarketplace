import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import { Empty, Tooltip } from "@/ui";
import { cn } from "@octop/ui";
import {
  AtSign,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Info,
  Plus,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { message } from "@/utils/message";
import { requestBlob } from "../../../api/request";
import { isNotFoundApiError } from "../../../utils/apiError";
import { saveBlobAsFile } from "../../../utils/saveBlobAsFile";
import { fileTreeIcon } from "../../../utils/fileTreeIcon";
import {
  buildDockPathTree,
  collectDockFolderPaths,
  dockFileBasename,
  listDockFilePathsForTree,
  mergeDockExpandedFolders,
  toDockWorkspaceApiPath,
  type DockFileRef,
  type DockPathTreeNode,
} from "../utils/dockFilePath";
import {
  FileContextMenu,
  MarqueeOverlay,
  OCTOP_WORKSPACE_PATHS_MIME,
  SelectionActionBar,
  normalizeWorkspaceMentionPath,
  serializeDraggedPaths,
  useComposerBridgeOptional,
  useContextMenuState,
  useMarqueeSelection,
  type FileContextMenuItem,
} from "../../../bots-theme/composer-bus";

const DOCK_FILE_LIST_CLASS =
  "box-border flex flex-1 min-h-0 flex-col gap-2.5 overflow-hidden bg-background px-4 py-3";

interface ChatDockFileListProps {
  agentId: string;
  filePaths: Array<string | DockFileRef>;
  onOpenFile: (path: string, agentId?: string | null) => void;
  /** Map producer agent_id → display name (team file dock). */
  agentNameById?: Record<string, string>;
}

interface ArtifactMenuTarget {
  path: string;
  relPath: string;
  agentId: string;
}

function collectVisibleFilePaths(
  nodes: readonly DockPathTreeNode[],
  expanded: ReadonlySet<string>,
  out: string[] = [],
): string[] {
  for (const node of nodes) {
    if (node.isDir) {
      if (expanded.has(node.path)) {
        collectVisibleFilePaths(node.children, expanded, out);
      }
    } else {
      const rel = normalizeWorkspaceMentionPath(node.path);
      if (rel) out.push(rel);
    }
  }
  return out;
}

function FolderRow({
  node,
  depth,
  expanded,
  onToggle,
}: {
  node: DockPathTreeNode;
  depth: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="box-border flex min-h-[32px] w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent px-3 py-0.5 pl-2.5 text-left [font:inherit] text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px] [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      style={{ paddingLeft: 10 + depth * 14 }}
      onClick={onToggle}
      aria-expanded={expanded}
      title={node.path}
    >
      {expanded ? (
        <ChevronDown size={15} strokeWidth={2} aria-hidden />
      ) : (
        <ChevronRight size={15} strokeWidth={2} aria-hidden />
      )}
      <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[12.5px] font-semibold">
        {node.name}
      </span>
    </button>
  );
}

function FileRow({
  node,
  relPath,
  depth,
  selected,
  draggable,
  downloading,
  onClick,
  onQuickAdd,
  onDownload,
  onContextMenu,
  onDragStart,
  quickAddLabel,
  downloadLabel,
  agentLabel,
}: {
  node: DockPathTreeNode;
  relPath: string;
  depth: number;
  selected: boolean;
  draggable: boolean;
  downloading: boolean;
  onClick: (e: MouseEvent) => void;
  onQuickAdd?: () => void;
  onDownload: () => void;
  onContextMenu: (e: MouseEvent) => void;
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  quickAddLabel: string;
  downloadLabel: string;
  agentLabel?: string;
}) {
  return (
    <div
      data-selectable-path={relPath}
      draggable={draggable}
      onDragStart={onDragStart}
      onContextMenu={onContextMenu}
      className={cn(
        "group/file-row box-border flex min-h-[36px] items-center gap-1.5 px-2 py-0.5 pl-2.5 transition-colors hover:bg-muted focus-within:bg-muted",
        selected &&
          "bg-primary/10 ring-1 ring-inset ring-primary/35 hover:bg-primary/15",
      )}
      style={{ paddingLeft: 10 + depth * 14 }}
    >
      <button
        type="button"
        className="inline-flex flex-1 min-w-0 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left [font:inherit] text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[-2px]"
        onClick={onClick}
        title={agentLabel ? `${node.path} · ${agentLabel}` : node.path}
      >
        <span
          className="inline-flex size-[18px] shrink-0 items-center justify-center text-muted-foreground"
          aria-hidden
        >
          {fileTreeIcon(node.path, 15)}
        </span>
        <span className="flex flex-1 min-w-0 flex-col gap-[1px]">
          <span className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-[13.5px] font-medium">
            {dockFileBasename(node.path)}
          </span>
          {agentLabel ? (
            <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[11px] font-normal text-muted-foreground">
              {agentLabel}
            </span>
          ) : null}
        </span>
      </button>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {onQuickAdd && (
          <Tooltip title={quickAddLabel}>
            <button
              type="button"
              className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-background p-0 text-muted-foreground opacity-100 transition-[opacity,background,color] duration-120 ease-[ease] [@media(hover:hover)_and_(pointer:fine)]:pointer-events-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/file-row:pointer-events-auto group-hover/file-row:opacity-100 group-focus-within/file-row:pointer-events-auto group-focus-within/file-row:opacity-100 hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:opacity-100"
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd();
              }}
              aria-label={quickAddLabel}
            >
              <Plus size={14} strokeWidth={2.2} />
            </button>
          </Tooltip>
        )}
        <Tooltip title={downloadLabel}>
          <button
            type="button"
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-background p-0 text-muted-foreground opacity-100 transition-[opacity,background,color] duration-120 ease-[ease] [@media(hover:hover)_and_(pointer:fine)]:pointer-events-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/file-row:pointer-events-auto group-hover/file-row:opacity-100 group-focus-within/file-row:pointer-events-auto group-focus-within/file-row:opacity-100 hover:not-disabled:border-[color-mix(in_srgb,var(--primary)_35%,transparent)] hover:not-disabled:bg-[color-mix(in_srgb,var(--primary)_8%,var(--background))] hover:not-disabled:text-primary focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-[1px] disabled:cursor-not-allowed disabled:opacity-45"
            onClick={(e) => {
              e.stopPropagation();
              onDownload();
            }}
            disabled={downloading}
            aria-label={downloadLabel}
          >
            <Download size={14} strokeWidth={2} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

function TreeNodes({
  nodes,
  depth,
  expanded,
  toggle,
  downloading,
  isSelected,
  canBridge,
  onFileClick,
  onQuickAdd,
  onDownload,
  onContextMenu,
  onDragStart,
  quickAddLabel,
  downloadLabel,
  defaultAgentId,
  agentNameById,
  showAgentLabels,
}: {
  nodes: DockPathTreeNode[];
  depth: number;
  expanded: Set<string>;
  toggle: (path: string) => void;
  downloading: string | null;
  isSelected: (relPath: string) => boolean;
  canBridge: boolean;
  onFileClick: (
    path: string,
    relPath: string,
    agentId: string,
    e: MouseEvent,
  ) => void;
  onQuickAdd?: (relPath: string) => void;
  onDownload: (path: string, agentId?: string | null) => void;
  onContextMenu: (e: MouseEvent, target: ArtifactMenuTarget) => void;
  onDragStart: (e: DragEvent<HTMLDivElement>, relPath: string) => void;
  quickAddLabel: string;
  downloadLabel: string;
  defaultAgentId: string;
  agentNameById?: Record<string, string>;
  showAgentLabels: boolean;
}) {
  return (
    <>
      {nodes.map((node) => {
        if (node.isDir) {
          const open = expanded.has(node.path);
          return (
            <div key={`d:${node.path}`}>
              <FolderRow
                node={node}
                depth={depth}
                expanded={open}
                onToggle={() => toggle(node.path)}
              />
              {open ? (
                <TreeNodes
                  nodes={node.children}
                  depth={depth + 1}
                  expanded={expanded}
                  toggle={toggle}
                  downloading={downloading}
                  isSelected={isSelected}
                  canBridge={canBridge}
                  onFileClick={onFileClick}
                  onQuickAdd={onQuickAdd}
                  onDownload={onDownload}
                  onContextMenu={onContextMenu}
                  onDragStart={onDragStart}
                  quickAddLabel={quickAddLabel}
                  downloadLabel={downloadLabel}
                  defaultAgentId={defaultAgentId}
                  agentNameById={agentNameById}
                  showAgentLabels={showAgentLabels}
                />
              ) : null}
            </div>
          );
        }
        const fileAgent = node.agentId || defaultAgentId;
        const downloadKey = `${fileAgent}\0${node.path}`;
        const relPath = normalizeWorkspaceMentionPath(node.path);
        const agentLabel =
          showAgentLabels && fileAgent
            ? agentNameById?.[fileAgent] || fileAgent
            : undefined;
        return (
          <FileRow
            key={`f:${downloadKey}`}
            node={node}
            relPath={relPath}
            depth={depth}
            selected={Boolean(relPath && isSelected(relPath))}
            draggable={Boolean(canBridge && relPath)}
            downloading={downloading === downloadKey}
            onClick={(e) => onFileClick(node.path, relPath, fileAgent, e)}
            onQuickAdd={
              canBridge && relPath && onQuickAdd
                ? () => onQuickAdd(relPath)
                : undefined
            }
            onDownload={() => onDownload(node.path, fileAgent)}
            onContextMenu={(e) =>
              onContextMenu(e, {
                path: node.path,
                relPath,
                agentId: fileAgent,
              })
            }
            onDragStart={(e) => onDragStart(e, relPath)}
            quickAddLabel={quickAddLabel}
            downloadLabel={downloadLabel}
            agentLabel={agentLabel}
          />
        );
      })}
    </>
  );
}

/**
 * PR-style path tree of tool-produced workspace files with Wave 3 marquee
 * multi-select, right-click context menu, drag-to-composer, and quick-add.
 */
export default function ChatDockFileList({
  agentId,
  filePaths,
  onOpenFile,
  agentNameById,
}: ChatDockFileListProps) {
  const { t } = useTranslation();
  const composer = useComposerBridgeOptional();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const menu = useContextMenuState<ArtifactMenuTarget>();

  const refs = useMemo(
    () => listDockFilePathsForTree(filePaths, agentId),
    [filePaths, agentId],
  );
  const showAgentLabels = useMemo(() => {
    const ids = new Set(
      refs.map((ref) => (ref.agentId || agentId || "").trim()).filter(Boolean),
    );
    if (ids.size > 1) return true;
    const only = [...ids][0];
    return Boolean(only && only !== agentId);
  }, [refs, agentId]);
  const tree = useMemo(() => buildDockPathTree(refs, agentId), [refs, agentId]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [downloading, setDownloading] = useState<string | null>(null);
  const seenFoldersRef = useRef<Set<string>>(new Set());

  // Expand newly appeared folders only; keep user collapse state.
  useEffect(() => {
    const folders = collectDockFolderPaths(tree);
    setExpanded((prev) => {
      const { expanded: next, seen } = mergeDockExpandedFolders(
        prev,
        folders,
        seenFoldersRef.current,
      );
      seenFoldersRef.current = seen;
      return next;
    });
  }, [tree]);

  const orderedFilePaths = useMemo(
    () => collectVisibleFilePaths(tree, expanded),
    [tree, expanded],
  );

  const marquee = useMarqueeSelection({
    containerRef: scrollRef,
    orderedKeys: orderedFilePaths,
    enabled: Boolean(composer),
  });

  const toggle = useCallback((path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleDownload = useCallback(
    async (path: string, fileAgentId?: string | null) => {
      const owner = (fileAgentId || agentId || "").trim();
      if (!owner || !path) return;
      const downloadKey = `${owner}\0${path}`;
      setDownloading(downloadKey);
      try {
        const blob = await requestBlob(
          `/agents/${encodeURIComponent(
            owner,
          )}/workspace/download?path=${encodeURIComponent(
            toDockWorkspaceApiPath(path, owner),
          )}`,
        );
        await saveBlobAsFile(blob, dockFileBasename(path) || "download");
      } catch (err: unknown) {
        if (isNotFoundApiError(err)) {
          message.warning(
            t(
              "chat.dockFileMaybeDeleted",
              "该文件可能为处理过程中的临时文件，当前已经被删除。",
            ),
          );
          return;
        }
        message.error(
          (err instanceof Error ? err.message : String(err)) ||
            t("workspace.downloadFailed", "下载失败"),
        );
      } finally {
        setDownloading(null);
      }
    },
    [agentId, t],
  );

  const handleFileClick = useCallback(
    (path: string, relPath: string, fileAgent: string, e: MouseEvent) => {
      if (relPath && marquee.handleItemClick(relPath, e)) {
        return;
      }
      onOpenFile(path, fileAgent);
    },
    [marquee, onOpenFile],
  );

  const handleDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>, relPath: string) => {
      if (!composer || !relPath) return;
      const pathsToDrag =
        marquee.isSelected(relPath) && marquee.selectedCount > 1
          ? Array.from(marquee.selectedPaths)
          : [relPath];
      e.dataTransfer.setData(
        OCTOP_WORKSPACE_PATHS_MIME,
        serializeDraggedPaths(pathsToDrag),
      );
      e.dataTransfer.setData(
        "text/plain",
        pathsToDrag.map((p) => `@${p}`).join(" "),
      );
      e.dataTransfer.effectAllowed = "copy";
    },
    [composer, marquee],
  );

  const contextMenuItems = useMemo<FileContextMenuItem[]>(() => {
    const target = menu.target;
    if (!target) return [];
    const items: FileContextMenuItem[] = [];
    const isMulti =
      Boolean(target.relPath) &&
      marquee.isSelected(target.relPath) &&
      marquee.selectedCount > 1;

    if (composer && target.relPath) {
      if (isMulti) {
        const selectedList = Array.from(marquee.selectedPaths);
        items.push({
          key: "batch-add",
          label: t("botsTheme.contextMenu.batchAddToComposer", {
            count: selectedList.length,
            defaultValue: "批量添加到输入框 ({{count}} 项)",
          }),
          icon: <Plus className="size-3.5" />,
          onSelect: () => {
            composer.addFiles(selectedList);
            marquee.clearSelection();
          },
        });
      } else {
        items.push({
          key: "add-single",
          label: t("botsTheme.contextMenu.addToComposer", {
            path: target.relPath,
            defaultValue: "添加到输入框 (@{{path}})",
          }),
          icon: <AtSign className="size-3.5" />,
          onSelect: () => {
            composer.addFiles([target.relPath]);
          },
        });
      }
    }

    items.push(
      {
        key: "preview",
        label: t("botsTheme.contextMenu.previewFile", "预览文件"),
        icon: <Eye className="size-3.5" />,
        dividerBefore: items.length > 0,
        onSelect: () => onOpenFile(target.path, target.agentId),
      },
      {
        key: "copy-path",
        label: t("botsTheme.contextMenu.copyRelativePath", "复制相对路径"),
        icon: <Copy className="size-3.5" />,
        onSelect: () => {
          const text = target.relPath || target.path;
          void navigator.clipboard?.writeText(text).then(
            () => message.success(t("common.copied", "已复制")),
            () => undefined,
          );
        },
      },
      {
        key: "download",
        label: t("common.download", "下载"),
        icon: <Download className="size-3.5" />,
        dividerBefore: true,
        onSelect: () => void handleDownload(target.path, target.agentId),
      },
    );
    return items;
  }, [composer, handleDownload, marquee, menu.target, onOpenFile, t]);

  const listHint = (
    <div
      className="m-0 flex shrink-0 items-start gap-2 rounded-lg border border-border bg-[color-mix(in_srgb,var(--muted)_88%,transparent)] px-3 py-2 text-[12px] leading-[1.55] text-muted-foreground"
      role="note"
    >
      <Info
        size={14}
        strokeWidth={2}
        className="mt-0.5 shrink-0 text-primary"
        aria-hidden
      />
      <p className="m-0 flex-1 min-w-0">
        {t(
          "chat.dockFileListHint",
          "当前仅列出执行过程中生成的文件，不代表最终一定存储，可能在处理结束后被大模型删除。",
        )}
      </p>
    </div>
  );

  if (refs.length === 0) {
    return (
      <div className={DOCK_FILE_LIST_CLASS}>
        {listHint}
        <div className="flex flex-1 min-h-0 items-center justify-center p-6">
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t(
              "chat.dockFileListEmpty",
              "暂无工具生成或发送的文件",
            )}
          />
        </div>
      </div>
    );
  }

  const downloadLabel = t("common.download", "下载");
  const quickAddLabel = t("botsTheme.selection.addToComposer", "添加到输入框");

  return (
    <div className={DOCK_FILE_LIST_CLASS}>
      {listHint}
      <div
        ref={scrollRef}
        onPointerDown={marquee.onContainerPointerDown}
        className="relative flex flex-1 min-h-0 flex-col overflow-auto rounded-lg border border-border bg-card select-none"
      >
        <div className="sticky top-0 z-[1] flex items-center justify-between gap-2 border-b border-border bg-[color-mix(in_srgb,var(--muted)_92%,transparent)] px-3 py-2 text-[12px] font-semibold text-muted-foreground">
          <span>
            {t("chat.dockFileListCount", {
              count: refs.length,
              defaultValue: "{{count}} 个文件",
            })}
          </span>
          {composer && (
            <span className="text-[11px] font-normal text-muted-foreground/80">
              {t(
                "botsTheme.selection.dragOrMultiHint",
                "右键 / 框选 / 拖拽引用",
              )}
            </span>
          )}
        </div>
        <div className="flex-1 pt-1 pb-2">
          <TreeNodes
            nodes={tree}
            depth={0}
            expanded={expanded}
            toggle={toggle}
            downloading={downloading}
            isSelected={marquee.isSelected}
            canBridge={Boolean(composer)}
            onFileClick={handleFileClick}
            onQuickAdd={
              composer ? (rel) => composer.addFiles([rel]) : undefined
            }
            onDownload={(p, aid) => void handleDownload(p, aid)}
            onContextMenu={menu.openAt}
            onDragStart={handleDragStart}
            quickAddLabel={quickAddLabel}
            downloadLabel={downloadLabel}
            defaultAgentId={agentId}
            agentNameById={agentNameById}
            showAgentLabels={showAgentLabels}
          />
        </div>
        {composer && (
          <SelectionActionBar
            selectedCount={marquee.selectedCount}
            onAddToComposer={() => {
              composer.addFiles(Array.from(marquee.selectedPaths));
              marquee.clearSelection();
            }}
            onClear={marquee.clearSelection}
          />
        )}
      </div>
      <MarqueeOverlay rect={marquee.marqueeRect} />
      <FileContextMenu
        open={menu.open}
        x={menu.x}
        y={menu.y}
        items={contextMenuItems}
        onClose={menu.close}
      />
    </div>
  );
}
