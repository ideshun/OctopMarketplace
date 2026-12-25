import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Cpu } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { UserComposerContext } from "../hooks/useChat";
import type { SkillSpec } from "../../Agent/Skills/useSkills";
import { useSkillDisplayName } from "../../Agent/Skills/skillDisplayNames";
import type { KnowledgeBase } from "../../../api/modules/knowledgeBases";
import type { ChatAgentOption } from "./ExpertAgentAvatar";
import ExpertAgentAvatar from "./ExpertAgentAvatar";
import { incomingShareProps } from "../../../components/SharedResourceBadge";
import { KnowledgeBaseAvatar } from "../../KnowledgeBases/knowledgeIcons";
import {
  ConnectorFace,
  type ChatConnectorOption,
} from "./ConnectorPickerPopover";
import { cn } from "@octop/ui";
import ContextChip, { type ContextChipVariant } from "./ContextChip";
import { Popover, Tooltip } from "@/ui";
import { skillChipIcon } from "../utils/skillChipIcon";
import { useCompactChatColumn } from "../hooks/useCompactChatColumn";
import {
  modelRefLabel,
  type ModelPickerOption,
} from "../../../utils/modelOptions";

export interface ComposerTagLookups {
  skills?: SkillSpec[];
  connectors?: ChatConnectorOption[];
  knowledgeBases?: KnowledgeBase[];
  agents?: ChatAgentOption[];
  models?: readonly ModelPickerOption[];
}

export interface ComposerTagItem {
  key: string;
  variant: ContextChipVariant;
  icon: ReactNode;
  label: string;
}

/** Turn-scoped composer context handed to the answering assistant bubble. */
export interface TurnComposerTagsValue {
  context?: UserComposerContext;
  lookups?: ComposerTagLookups;
}

const TurnComposerTagsContext = createContext<TurnComposerTagsValue>({});

export function TurnComposerTagsProvider({
  context,
  lookups,
  children,
}: TurnComposerTagsValue & { children: ReactNode }) {
  return (
    <TurnComposerTagsContext.Provider value={{ context, lookups }}>
      {children}
    </TurnComposerTagsContext.Provider>
  );
}

function useComposerTagItems(
  context?: UserComposerContext,
  lookups?: ComposerTagLookups,
): ComposerTagItem[] {
  const skillDisplayName = useSkillDisplayName();

  return useMemo(() => {
    if (!context) return [];

    const items: ComposerTagItem[] = [];

    // 模型放最前（在连接器/技能等列表之前），与下方标签顺序保持一致。
    if (context.model) {
      items.push({
        key: `model-${context.model}`,
        variant: "model",
        icon: <Cpu size={11} strokeWidth={2.2} aria-hidden />,
        label: modelRefLabel(context.model, lookups?.models),
      });
    }

    for (const slug of context.skills ?? []) {
      const skill = lookups?.skills?.find(
        (s) => s.slug.toLowerCase() === slug.toLowerCase(),
      );
      items.push({
        key: `skill-${slug}`,
        variant: "skill",
        icon: skill ? skillChipIcon(skill) : "✦",
        label: skill
          ? skillDisplayName(skill)
          : skillDisplayName({ slug, name: slug }),
      });
    }

    for (const name of context.connectors ?? []) {
      const connector = lookups?.connectors?.find(
        (c) => c.mcp_server_name === name,
      );
      items.push({
        key: `connector-${name}`,
        variant: "connector",
        icon: connector ? (
          <ConnectorFace
            kind={connector.kind}
            avatarIcon={connector.avatar_icon}
            avatarUrl={connector.avatar_url}
            size={14}
          />
        ) : (
          "⛓"
        ),
        label: connector?.label || name,
      });
    }

    for (const id of context.knowledgeBaseIds ?? []) {
      const knowledgeBase = lookups?.knowledgeBases?.find(
        (base) => base.id === id,
      );
      items.push({
        key: `knowledge-${id}`,
        variant: "knowledge",
        icon: (
          <KnowledgeBaseAvatar
            iconUrl={knowledgeBase?.icon_url}
            iconName={knowledgeBase?.icon_name}
            size={knowledgeBase?.icon_url?.trim() ? 16 : 11}
          />
        ),
        label: knowledgeBase?.name || id,
      });
    }

    for (const id of context.targetAgents ?? []) {
      const agent = lookups?.agents?.find((a) => a.agent_id === id);
      items.push({
        key: `agent-${id}`,
        variant: "expert",
        icon: (
          <ExpertAgentAvatar
            iconName={agent?.icon_name}
            iconUrl={agent?.icon_url}
            color={agent?.color}
            size={16}
            iconSize={9}
            muted
            managedRunner={agent?.managed_runner}
            {...incomingShareProps(agent)}
          />
        ),
        label: agent?.name || id,
      });
    }

    return items;
  }, [context, lookups, skillDisplayName]);
}

/** Inline chips for short lists. */
function ComposerTagChips({
  tags,
  iconOnlyModels = false,
  className,
}: {
  tags: ComposerTagItem[];
  iconOnlyModels?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {tags.map((tag) => {
        const isIconOnly = iconOnlyModels && tag.variant === "model";
        const chip = (
          <ContextChip
            variant={tag.variant}
            icon={tag.icon}
            label={tag.label}
            compact
            iconOnly={isIconOnly}
          />
        );
        return isIconOnly ? (
          <Tooltip key={tag.key} title={tag.label}>
            {chip}
          </Tooltip>
        ) : (
          <ContextChip
            key={tag.key}
            variant={tag.variant}
            icon={tag.icon}
            label={tag.label}
            compact
          />
        );
      })}
    </div>
  );
}

const COLLAPSED_TAG_LIMIT = 3;
const STACK_ICONS = 4;
/** 紧凑 chip 内边距/边框/图标/间隙占位：2px 边框 + 20px 左右 padding + 16px 图标 + 4px gap */
const CHIP_CHROME_WIDTH = 42;
const TAG_GAP = 4;
const ICON_ONLY_WIDTH = 24;
const STACK_CIRCLE_WIDTH = 20;
const STACK_OVERLAP_STEP = 14;

/** 展示档位：0=模型全名+标签全展开，1=模型全名+标签折叠成图标栈，2=模型纯图标+标签折叠 */
type FitTier = 0 | 1 | 2;

let labelMeasureCtx: CanvasRenderingContext2D | null | undefined;

/** 估算 compact chip 内文字宽度（不使用布局反馈，避免档位切换引发抖动/卡死）。 */
function measureLabelWidth(label: string): number {
  if (labelMeasureCtx === undefined && typeof document !== "undefined") {
    try {
      labelMeasureCtx = document.createElement("canvas").getContext("2d");
    } catch {
      labelMeasureCtx = null;
    }
  }
  if (labelMeasureCtx) {
    labelMeasureCtx.font =
      '400 11px Inter, -apple-system, "Segoe UI", "Noto Sans SC", sans-serif';
    return labelMeasureCtx.measureText(label).width;
  }
  let width = 0;
  for (const ch of label) {
    width += ch.charCodeAt(0) > 0x2e80 ? 11 : 6.2;
  }
  return width;
}

function compactChipWidth(tag: ComposerTagItem): number {
  const maxWidth = tag.variant === "model" ? 260 : 180;
  return Math.min(maxWidth, CHIP_CHROME_WIDTH + measureLabelWidth(tag.label));
}

function joinWidths(a: number, b: number): number {
  return a > 0 && b > 0 ? a + b + TAG_GAP : a + b;
}

/**
 * Turn context chips rendered inside the assistant meta row.
 * 档位同时由数量与可用宽度决定：窄列/标签数量超过上限直接折叠；其余情况按可用宽度
 * 选最宽松且放得下的档位（放不下就折叠标签、再放不下就把模型收成纯图标），避免换行/重叠。
 */
export function TurnComposerTags() {
  const { t } = useTranslation();
  const { context, lookups } = useContext(TurnComposerTagsContext);
  const tags = useComposerTagItems(context, lookups);
  const compactColumn = useCompactChatColumn();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [availW, setAvailW] = useState<number | null>(null);
  const [bump, setBump] = useState(0);

  // 模型是独立维度，不随连接器/技能等折叠进图标栈：始终单独成 chip 展示。
  const modelTags = useMemo(
    () => tags.filter((tag) => tag.variant === "model"),
    [tags],
  );
  const contextTags = useMemo(
    () => tags.filter((tag) => tag.variant !== "model"),
    [tags],
  );
  const tagsKey = useMemo(
    () => tags.map((tag) => `${tag.key}:${tag.label}`).join("\u0001"),
    [tags],
  );
  const hasModel = modelTags.length > 0;

  // 可用宽度 = 外层元信息行宽度 - 同排其他兄弟（操作图标/用量/时间戳）- 间距；
  // 外层行是满宽容器，宽度与档位无关，不会因档位切换产生测量反馈循环。
  const measureAvailable = () => {
    const root = rootRef.current;
    const inner = root?.parentElement;
    const row = inner?.parentElement;
    if (!root || !inner || !row) return null;
    const rowW = row.clientWidth;
    if (rowW <= 0) return null;
    const cs = getComputedStyle(inner);
    const gap = parseFloat(cs.columnGap || cs.gap || "0") || 0;
    let used = 0;
    let siblings = 0;
    for (const child of Array.from(inner.children)) {
      if (child === root) continue;
      const rect = child.getBoundingClientRect();
      // 取 rect 与 scrollWidth 较大值，避免被 flex 压扁的兄弟（如用量 pill）低估占用宽度
      const scrollW = (child as HTMLElement).scrollWidth || 0;
      used += Math.max(rect.width, scrollW);
      siblings += 1;
    }
    const pad =
      (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    // 根节点的兄弟数为 siblings，间距共 siblings 个（根节点自己占一个间隙）
    return Math.max(0, rowW - used - gap * siblings - pad);
  };

  // 每次渲染后在绘制前重测可用宽度；用 ref 比较，值没变就不 setState（避免 layout effect 自激循环）
  const availRef = useRef<number | null>(null);
  const syncAvail = () => {
    const next = measureAvailable();
    if (next == null) return;
    const prev = availRef.current;
    if (prev != null && Math.abs(prev - next) <= 0.5) return;
    availRef.current = next;
    setAvailW(next);
  };

  useLayoutEffect(() => {
    if (tags.length === 0) return;
    syncAvail();
  });

  // 外层行宽度变化（窗口缩放 / 侧栏拖拽 / 面板开合）时重新测量
  useEffect(() => {
    if (tags.length === 0) return;
    const row = rootRef.current?.parentElement?.parentElement;
    if (!row || typeof ResizeObserver === "undefined") return;
    syncAvail();
    const observer = new ResizeObserver(syncAvail);
    observer.observe(row);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagsKey]);

  // 兜底：标签/可用宽度/窄列状态变化时清除手动追加的收紧
  useEffect(() => {
    setBump(0);
  }, [tagsKey, availW, compactColumn]);

  const baseTier: FitTier = compactColumn
    ? 2
    : contextTags.length > COLLAPSED_TAG_LIMIT
    ? 1
    : 0;
  const maxTier: FitTier = hasModel ? 2 : 1;

  // 估算各档位所需宽度
  const modelFullW =
    modelTags.reduce((sum, tag) => sum + compactChipWidth(tag), 0) +
    TAG_GAP * Math.max(0, modelTags.length - 1);
  const modelIconW =
    modelTags.length * ICON_ONLY_WIDTH +
    TAG_GAP * Math.max(0, modelTags.length - 1);
  const stackW = (() => {
    const n = contextTags.length;
    if (n === 0) return 0;
    return (
      STACK_CIRCLE_WIDTH +
      (Math.min(n, STACK_ICONS) - 1) * STACK_OVERLAP_STEP +
      (n > STACK_ICONS ? STACK_OVERLAP_STEP : 0)
    );
  })();
  const neededWidth: Record<FitTier, number> = {
    0:
      tags.reduce((sum, tag) => sum + compactChipWidth(tag), 0) +
      TAG_GAP * Math.max(0, tags.length - 1),
    1: joinWidths(modelFullW, stackW),
    2: joinWidths(modelIconW, stackW),
  };

  let desiredTier: FitTier = baseTier;
  if (availW != null) {
    while (desiredTier < maxTier && neededWidth[desiredTier] > availW - 2) {
      desiredTier = (desiredTier + 1) as FitTier;
    }
  }
  const fitTier = Math.min(maxTier, desiredTier + bump) as FitTier;

  // 实际渲染后若仍换行/溢出（估算误差或字体差异），再收紧一档（绘制前完成，不闪烁）
  useLayoutEffect(() => {
    if (tags.length === 0 || fitTier >= maxTier) return;
    const el = rootRef.current;
    if (!el) return;
    const inner = el.parentElement;
    const wrapped = el.getBoundingClientRect().height > 28;
    const clipped =
      el.scrollWidth > el.clientWidth + 1 ||
      (inner ? inner.scrollWidth > inner.clientWidth + 1 : false);
    if (wrapped || clipped) {
      setBump((prev) => prev + 1);
    }
  }, [tags.length, tagsKey, fitTier, maxTier]);

  if (tags.length === 0) return null;

  const modelChips =
    modelTags.length > 0 ? (
      <ComposerTagChips tags={modelTags} iconOnlyModels={fitTier === 2} />
    ) : null;

  const stackButton =
    contextTags.length > 0 ? (
      <Popover
        trigger="click"
        placement="top"
        open={open}
        onOpenChange={setOpen}
        overlayPadding="none"
        content={
          <div className="max-w-[380px] p-2">
            <ComposerTagChips tags={contextTags} className="gap-1.5" />
          </div>
        }
      >
        <button
          type="button"
          aria-label={t("chat.composerContextLabel")}
          className="flex shrink-0 cursor-pointer items-center"
        >
          {contextTags.slice(0, STACK_ICONS).map((tag, index) => (
            <span
              key={tag.key}
              className={cn(
                "flex size-5 items-center justify-center overflow-hidden rounded-full bg-background ring-1 ring-border",
                index > 0 && "-ml-1.5",
              )}
            >
              {tag.icon}
            </span>
          ))}
          {contextTags.length > STACK_ICONS && (
            <span className="-ml-1.5 flex size-5 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-1 ring-border">
              +{contextTags.length - STACK_ICONS}
            </span>
          )}
        </button>
      </Popover>
    ) : null;

  return (
    <div
      ref={rootRef}
      className="flex min-w-0 shrink-0 flex-wrap items-center gap-1"
    >
      {fitTier === 0 ? (
        <ComposerTagChips tags={tags} />
      ) : (
        <>
          {modelChips}
          {stackButton}
        </>
      )}
    </div>
  );
}
