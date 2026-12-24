import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Popover, PopoverContent, PopoverTrigger, cn } from "@octop/ui";
import { Coins, ListTodo } from "lucide-react";
import type { TokenUsage } from "../../api/types";
import type { TodoListItem } from "../../utils/parseWriteTodos";
import ContextWindowRing from "../../pages/Chat/components/ContextWindowRing";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";

export function formatCompactTokenCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}k`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
}

export function computeCacheHitPercent(
  usage: TokenUsage | null | undefined,
): number | null {
  if (!usage) return null;
  const input = usage.input_tokens;
  const cacheRead = usage.cache_read_tokens;
  if (
    typeof input !== "number" ||
    input <= 0 ||
    typeof cacheRead !== "number" ||
    cacheRead <= 0
  ) {
    return null;
  }
  return Math.min(100, Math.round((cacheRead / input) * 100));
}

interface BotsComposerStatusStripProps {
  sessionUsage: TokenUsage | null;
  contextUsedTokens: number | null;
  contextMaxTokens: number;
  agentId?: string | null;
  threadId?: string | null;
  selectedConnectors?: string[];
  decisionSaved?: number;
  onCompact?: () => void;
  compactDisabled?: boolean;
  todoItems?: TodoListItem[];
  todoLive?: boolean;
}

export default function BotsComposerStatusStrip({
  sessionUsage,
  contextUsedTokens,
  contextMaxTokens,
  agentId,
  threadId,
  selectedConnectors,
  decisionSaved = 0,
  onCompact,
  compactDisabled = false,
  todoItems = [],
  todoLive = false,
}: BotsComposerStatusStripProps) {
  const { t } = useTranslation();
  const { isMobile, inspectorOpen, activeInspectorPanel, openInspectorPanel } =
    useBotsWorkspace();

  const totalTokens = useMemo(() => {
    if (!sessionUsage) return null;
    if (
      typeof sessionUsage.total_tokens === "number" &&
      sessionUsage.total_tokens > 0
    ) {
      return sessionUsage.total_tokens;
    }
    const sum =
      (sessionUsage.input_tokens ?? 0) + (sessionUsage.output_tokens ?? 0);
    return sum > 0 ? sum : null;
  }, [sessionUsage]);

  const cacheHitPct = useMemo(
    () => computeCacheHitPercent(sessionUsage),
    [sessionUsage],
  );

  const todoDone = todoItems.filter(
    (item) => item.status === "completed",
  ).length;
  const showTodoPill =
    todoItems.length > 0 &&
    (!inspectorOpen || activeInspectorPanel !== "todos");
  const showRing = Boolean(agentId && threadId && (contextUsedTokens ?? 0) > 0);

  if (totalTokens == null && !showRing && !showTodoPill) {
    return null;
  }

  const fmtExact = (n: number) => new Intl.NumberFormat("en-US").format(n);
  const unit = t("chatUsage.tokenUnit", "tokens");

  const breakdownRows: Array<{ label: string; value: string }> = [];
  if (sessionUsage) {
    if (typeof sessionUsage.input_tokens === "number") {
      breakdownRows.push({
        label: t("chatUsage.input", "输入"),
        value: `${fmtExact(sessionUsage.input_tokens)} ${unit}`,
      });
    }
    if (
      typeof sessionUsage.cache_read_tokens === "number" &&
      sessionUsage.cache_read_tokens > 0
    ) {
      breakdownRows.push({
        label: t("chatUsage.cacheRead", "缓存读取"),
        value: `${fmtExact(sessionUsage.cache_read_tokens)} ${unit}`,
      });
    }
    if (cacheHitPct != null) {
      breakdownRows.push({
        label: t("chatUsage.cacheHit", "缓存命中"),
        value: `${cacheHitPct}%`,
      });
    }
    if (typeof sessionUsage.output_tokens === "number") {
      breakdownRows.push({
        label: t("chatUsage.output", "输出"),
        value: `${fmtExact(sessionUsage.output_tokens)} ${unit}`,
      });
    }
    if (decisionSaved > 0) {
      breakdownRows.push({
        label: t("chatUsage.decisionSaved", "决策节省"),
        value: `${fmtExact(decisionSaved)} ${unit}`,
      });
    }
  }

  return (
    <div
      data-slot="bots-composer-status-strip"
      className="box-border w-full shrink-0 bg-background px-[var(--chat-composer-pad-x,32px)] pt-1 pb-0 max-md:px-3"
    >
      <div className="mx-auto flex w-full max-w-[var(--chat-composer-max,960px)] items-center justify-between gap-2 text-[11px] text-muted-foreground">
        {/* Left: Total Session Tokens + Cache Hit Rate */}
        <div className="flex min-w-0 items-center gap-2">
          {totalTokens != null && (
            <Popover>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-md border border-transparent bg-transparent px-1.5 text-[11px] text-muted-foreground tabular-nums transition-colors hover:border-border/80 hover:bg-muted/60 hover:text-foreground"
                  >
                    <Coins size={12} className="shrink-0 opacity-75" />
                    <span>
                      {t("botsTheme.composer.sessionTotal", {
                        tokens: formatCompactTokenCount(totalTokens),
                        defaultValue: "总计 {{tokens}} tok",
                      })}
                    </span>
                    {cacheHitPct != null && (
                      <>
                        <span className="opacity-40" aria-hidden>
                          ·
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t("botsTheme.composer.cacheHitRate", {
                            percent: cacheHitPct,
                            defaultValue: "缓存命中 {{percent}}%",
                          })}
                        </span>
                      </>
                    )}
                  </button>
                }
              />
              <PopoverContent
                side="top"
                align="start"
                className="w-[17rem] max-w-[calc(100vw-2rem)] p-0"
              >
                <div className="px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-popover-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Coins className="size-3.5 text-muted-foreground" />
                      {t("chatUsage.sessionTotal", "会话总计")}
                    </span>
                    <span className="tabular-nums">
                      {fmtExact(totalTokens)} {unit}
                    </span>
                  </div>
                  {breakdownRows.length > 0 && (
                    <dl className="mt-2 mb-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-border pt-2 text-xs">
                      {breakdownRows.map((row) => (
                        <div key={row.label} className="contents">
                          <dt className="text-muted-foreground">{row.label}</dt>
                          <dd className="m-0 text-right text-popover-foreground tabular-nums">
                            {row.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>

        {/* Right: Compact Context Ring + Todo Progress Pill */}
        <div className="flex shrink-0 items-center gap-1.5">
          {showTodoPill && (
            <button
              type="button"
              onClick={() => openInspectorPanel("todos")}
              className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2 text-[11px] font-medium text-foreground/85 tabular-nums transition-colors hover:bg-accent"
            >
              <ListTodo
                size={12}
                className={cn(todoLive && "animate-pulse text-primary")}
              />
              <span>
                {todoDone}/{todoItems.length}
              </span>
            </button>
          )}
          {showRing && (
            <ContextWindowRing
              usedTokens={contextUsedTokens}
              maxTokens={contextMaxTokens}
              agentId={agentId}
              threadId={threadId}
              selectedConnectors={selectedConnectors}
              isMobile={isMobile}
              decisionSaved={decisionSaved}
              onCompact={onCompact}
              compactDisabled={compactDisabled}
            />
          )}
        </div>
      </div>
    </div>
  );
}
