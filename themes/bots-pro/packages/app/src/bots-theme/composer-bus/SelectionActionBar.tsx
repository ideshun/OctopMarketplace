import { useTranslation } from "react-i18next";
import { Button, cn } from "@octop/ui";
import { Plus, X } from "lucide-react";

export interface SelectionActionBarProps {
  selectedCount: number;
  onAddToComposer: () => void;
  onClear: () => void;
  className?: string;
}

/**
 * Sticky bottom floating bar shown when 1+ files/artifacts are selected
 * via marquee rubber-band or Cmd/Shift multi-select.
 */
export function SelectionActionBar({
  selectedCount,
  onAddToComposer,
  onClear,
  className,
}: SelectionActionBarProps) {
  const { t } = useTranslation();
  if (selectedCount <= 0) return null;

  return (
    <div
      data-slot="selection-action-bar"
      data-marquee-ignore="true"
      role="region"
      aria-label={t("botsTheme.selection.barLabel", "已选文件操作")}
      className={cn(
        "sticky bottom-2 z-20 mx-2 mt-auto flex items-center justify-between gap-2 rounded-lg border border-border bg-popover/95 px-2.5 py-1.5 shadow-md backdrop-blur-sm",
        className,
      )}
    >
      <span className="text-xs font-medium text-foreground tabular-nums">
        {t("botsTheme.selection.selectedCount", {
          count: selectedCount,
          defaultValue: "已选 {{count}} 项",
        })}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          className="h-7 gap-1 px-2.5 text-xs"
          onClick={onAddToComposer}
        >
          <Plus className="size-3.5" />
          {t("botsTheme.selection.addToComposer", "添加到输入框")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
          onClick={onClear}
        >
          <X className="size-3.5" />
          {t("botsTheme.selection.clear", "清空")}
        </Button>
      </div>
    </div>
  );
}
