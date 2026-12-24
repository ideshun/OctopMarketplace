import type { ReactNode } from "react";

interface TabPanelHeaderProps {
  icon: ReactNode;
  title: string;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}

export function TabPanelHeader({
  icon,
  title,
  description,
  meta,
  actions,
}: TabPanelHeaderProps) {
  // 网格布局：图标与标题行为同一行（图标在行内垂直居中，兼容任意图标尺寸/按钮高度），
  // 描述固定在右列第二行，与标题左对齐。
  return (
    <div className="mt-0 mb-3.5 grid shrink-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
      <span
        className="row-start-1 inline-flex shrink-0 items-center self-center text-muted-foreground"
        aria-hidden="true"
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className="m-0 shrink-0 text-base leading-[1.4] font-semibold">
            {title}
          </h3>
          {meta ? <div className="min-w-0">{meta}</div> : null}
        </div>
        {actions ? (
          <div className="flex min-w-0 max-w-full shrink items-center gap-2.5">
            {actions}
          </div>
        ) : null}
      </div>
      {description ? (
        <div className="col-start-2 mt-[3px] mb-0 text-[13px] leading-[1.5] text-muted-foreground">
          {description}
        </div>
      ) : null}
    </div>
  );
}
