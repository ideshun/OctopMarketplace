import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Tooltip, TooltipContent, TooltipTrigger, cn } from "@octop/ui";
import { message } from "@/utils/message";
import {
  CheckCircle2,
  Circle,
  CircleDot,
  Copy,
  ListTodo,
  Loader2,
  MessageSquarePlus,
  XCircle,
} from "lucide-react";
import {
  countCompletedTodos,
  type TodoListItem,
} from "../../utils/parseWriteTodos";
import { useBotsWorkspace } from "../shell/BotsWorkspaceContext";
import {
  FileContextMenu,
  useComposerBridgeOptional,
  useContextMenuState,
  type FileContextMenuItem,
} from "../composer-bus";

type TodoFilter = "all" | "active" | "completed";

function renderStatusIcon(
  status: TodoListItem["status"],
  isStreaming: boolean,
) {
  if (status === "in_progress" && isStreaming) {
    return <Loader2 className="size-4 shrink-0 animate-spin text-primary" />;
  }
  switch (status) {
    case "completed":
      return <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />;
    case "in_progress":
      return <CircleDot className="size-4 shrink-0 text-primary" />;
    case "cancelled":
      return <XCircle className="size-4 shrink-0 text-destructive/80" />;
    default:
      return <Circle className="size-4 shrink-0 text-muted-foreground/70" />;
  }
}

export default function TodosInspectorPanel() {
  const { t } = useTranslation();
  const { chatStage } = useBotsWorkspace();
  const composer = useComposerBridgeOptional();
  const [filter, setFilter] = useState<TodoFilter>("all");
  const menu = useContextMenuState<TodoListItem>();

  const items = useMemo(
    () => chatStage?.todoItems ?? [],
    [chatStage?.todoItems],
  );
  const live = chatStage?.todoLive ?? false;

  const completedCount = useMemo(() => countCompletedTodos(items), [items]);
  const activeCount = useMemo(
    () =>
      items.filter(
        (item) => item.status === "pending" || item.status === "in_progress",
      ).length,
    [items],
  );
  const doneGroupCount = items.length - activeCount;
  const percent =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const visibleItems = useMemo(() => {
    if (filter === "active") {
      return items.filter(
        (item) => item.status === "pending" || item.status === "in_progress",
      );
    }
    if (filter === "completed") {
      return items.filter(
        (item) => item.status === "completed" || item.status === "cancelled",
      );
    }
    return items;
  }, [filter, items]);

  const askAboutTodo = useCallback(
    (item: TodoListItem) => {
      if (!composer) return;
      const statusText = t(`chatUsage.todoStatus.${item.status}`, item.status);
      composer.addText(
        t("botsTheme.todos.followUpTemplate", {
          content: item.content,
          status: statusText,
          defaultValue: "关于待办「{{content}}」({{status}})：",
        }),
      );
    },
    [composer, t],
  );

  const contextMenuItems = useMemo<FileContextMenuItem[]>(() => {
    const target = menu.target;
    if (!target) return [];
    const out: FileContextMenuItem[] = [];
    if (composer) {
      out.push({
        key: "follow-up",
        label: t("botsTheme.todos.followUp", "追问此待办"),
        icon: <MessageSquarePlus className="size-3.5" />,
        onSelect: () => askAboutTodo(target),
      });
    }
    out.push({
      key: "copy",
      label: t("botsTheme.todos.copyContent", "复制待办内容"),
      icon: <Copy className="size-3.5" />,
      onSelect: () => {
        void navigator.clipboard?.writeText(target.content).then(
          () => message.success(t("common.copied", "已复制")),
          () => undefined,
        );
      },
    });
    return out;
  }, [askAboutTodo, composer, menu.target, t]);

  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-xs text-muted-foreground">
        <ListTodo className="size-8 opacity-35" />
        <p className="m-0">
          {t("botsTheme.inspector.noTodos", "当前会话暂无待办事项")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Progress Header + Filter Chips */}
      <div className="shrink-0 border-b border-border/70 px-3.5 py-3">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-foreground">
            <span>{t("chatUsage.todoListTitle", "任务进度")}</span>
            {live && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-px text-[10px] font-medium text-primary">
                <Loader2 className="size-2.5 animate-spin" />
                {t("botsTheme.todos.live", "执行中")}
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {completedCount}/{items.length} ({percent}%)
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center gap-1">
          {(
            [
              {
                key: "all" as const,
                label: t("botsTheme.todos.filterAll", "全部"),
                count: items.length,
              },
              {
                key: "active" as const,
                label: t("botsTheme.todos.filterActive", "进行中"),
                count: activeCount,
              },
              {
                key: "completed" as const,
                label: t("botsTheme.todos.filterCompleted", "已完成"),
                count: doneGroupCount,
              },
            ] as const
          ).map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={cn(
                "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2 text-[11px] font-medium transition-colors",
                filter === chip.key
                  ? "border-primary/35 bg-primary/12 text-primary"
                  : "border-transparent bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              <span>{chip.label}</span>
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                {chip.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Todo List */}
      <div className="flex-1 overflow-y-auto p-3">
        {visibleItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            {t("botsTheme.todos.filterEmpty", "该筛选下暂无待办")}
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {visibleItems.map((item) => {
              const isDone =
                item.status === "completed" || item.status === "cancelled";
              return (
                <li
                  key={item.id}
                  onContextMenu={(e) => menu.openAt(e, item)}
                  className={cn(
                    "group/todo flex items-start gap-2 rounded-lg border border-border/70 bg-background/70 px-2.5 py-2 transition-colors hover:border-border hover:bg-accent/40",
                    item.status === "in_progress" &&
                      "border-primary/30 bg-primary/[0.03]",
                  )}
                >
                  <span className="mt-0.5 inline-flex">
                    {renderStatusIcon(item.status, live)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        "m-0 text-xs leading-relaxed break-words",
                        isDone
                          ? "text-muted-foreground line-through"
                          : "text-foreground",
                      )}
                    >
                      {item.content}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge
                        variant={
                          item.status === "in_progress"
                            ? "default"
                            : "secondary"
                        }
                        className="h-4 px-1.5 py-0 text-[10px] font-normal"
                      >
                        {t(`chatUsage.todoStatus.${item.status}`, item.status)}
                      </Badge>
                    </div>
                  </div>
                  {composer && (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            onClick={() => askAboutTodo(item)}
                            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-background p-0 text-muted-foreground opacity-0 transition-opacity group-hover/todo:opacity-100 hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:opacity-100"
                            aria-label={t(
                              "botsTheme.todos.followUp",
                              "追问此待办",
                            )}
                          >
                            <MessageSquarePlus className="size-3.5" />
                          </button>
                        }
                      />
                      <TooltipContent side="top">
                        {t("botsTheme.todos.followUp", "追问此待办")}
                      </TooltipContent>
                    </Tooltip>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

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
