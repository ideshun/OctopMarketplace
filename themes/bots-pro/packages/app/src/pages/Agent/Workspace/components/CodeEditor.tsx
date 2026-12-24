/**
 * CodeEditor — Monaco-based IDE editor for workspace text/code files.
 *
 * Lazy-loads the editor so Monaco is fetched only when a user edits a
 * file. The full ``min/vs`` tree, including workers, is served from this
 * origin at ``/monaco/vs``. Language comes from ``getEditorLanguage``.
 *
 * While an ancestor dock panel has ``data-dock-resizing``, automaticLayout
 * is paused so popup/right-panel resize stays smooth; layout() runs once
 * when resizing ends.
 */

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Spin } from "@/ui";
import { Plus } from "lucide-react";
import type { OnMount } from "@monaco-editor/react";
import { useTheme } from "../../../../context/ThemeContext";
import { getEditorLanguage } from "../utils/editorLanguage";
import { useComposerBridgeOptional } from "../../../../bots-theme/composer-bus";

const MonacoEditor = lazy(() => import("@/components/monaco"));

interface CodeEditorProps {
  path: string;
  value: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
  /** Override the Monaco language derived from the file extension. */
  language?: string;
  /** Explicit CSS height when hosted outside a flex-1 dock container. */
  height?: string;
}

export default function CodeEditor({
  path,
  value,
  onChange,
  readOnly = false,
  language,
  height = "100%",
}: CodeEditorProps) {
  const { t } = useTranslation();
  const resolvedLanguage = language ?? getEditorLanguage(path);
  const { isDark } = useTheme();
  const composer = useComposerBridgeOptional();
  const composerRef = useRef(composer);
  composerRef.current = composer;
  const pathRef = useRef(path);
  pathRef.current = path;
  const languageRef = useRef(resolvedLanguage);
  languageRef.current = resolvedLanguage;
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const disposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const [selectedRange, setSelectedRange] = useState<{
    startLine: number;
    endLine: number;
    text: string;
  } | null>(null);
  const editorRef = useRef<{
    updateOptions: (opts: { automaticLayout?: boolean }) => void;
    layout: () => void;
  } | null>(null);

  useEffect(() => {
    return () => {
      for (const d of disposablesRef.current) {
        try {
          d.dispose();
        } catch {
          /* ignore */
        }
      }
      disposablesRef.current = [];
    };
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const panel = wrap.closest("[data-dock-panel]");
    if (!panel) return;

    const sync = () => {
      const editor = editorRef.current;
      if (!editor) return;
      const resizing = panel.getAttribute("data-dock-resizing") === "1";
      editor.updateOptions({ automaticLayout: !resizing });
      if (!resizing) editor.layout();
    };

    sync();
    const mo = new MutationObserver(sync);
    mo.observe(panel, {
      attributes: true,
      attributeFilter: ["data-dock-resizing"],
    });
    return () => mo.disconnect();
  }, []);

  const handleMount: OnMount = (editor) => {
    editorRef.current = editor;
    const panel = wrapRef.current?.closest("[data-dock-panel]");
    if (panel?.getAttribute("data-dock-resizing") === "1") {
      editor.updateOptions({ automaticLayout: false });
    }

    // Dispose any prior registrations on remount.
    for (const d of disposablesRef.current) {
      try {
        d.dispose();
      } catch {
        /* ignore */
      }
    }
    disposablesRef.current = [];

    if (composerRef.current && pathRef.current) {
      const actionDisposable = editor.addAction({
        id: "octop.addSelectionToChat",
        label: t("botsTheme.composer.addSelectionToChat", "添加到会话输入框"),
        contextMenuGroupId: "navigation",
        contextMenuOrder: 1,
        run: (ed) => {
          const bridge = composerRef.current;
          const model = ed.getModel();
          const sel = ed.getSelection();
          if (!bridge || !model || !sel) return;
          if (sel.isEmpty()) {
            bridge.addFiles([pathRef.current]);
            return;
          }
          const selectedText = model.getValueInRange(sel);
          if (!selectedText.trim()) return;
          bridge.addQuote({
            text: selectedText,
            filePath: pathRef.current,
            startLine: sel.startLineNumber,
            endLine: sel.endLineNumber,
            language: languageRef.current,
          });
        },
      });
      if (actionDisposable) {
        disposablesRef.current.push(actionDisposable);
      }

      const selDisposable = editor.onDidChangeCursorSelection((ev) => {
        const model = editor.getModel();
        const sel = ev.selection;
        if (!model || !sel || sel.isEmpty()) {
          setSelectedRange(null);
          return;
        }
        const selectedText = model.getValueInRange(sel);
        if (!selectedText.trim()) {
          setSelectedRange(null);
          return;
        }
        setSelectedRange({
          startLine: sel.startLineNumber,
          endLine: sel.endLineNumber,
          text: selectedText,
        });
      });
      if (selDisposable) {
        disposablesRef.current.push(selDisposable);
      }
    }
  };

  const fallback = (
    <div className="flex justify-center p-8">
      <Spin />
    </div>
  );

  const lineLabel =
    selectedRange != null
      ? selectedRange.startLine === selectedRange.endLine
        ? `L${selectedRange.startLine}`
        : `L${selectedRange.startLine}-L${selectedRange.endLine}`
      : "";

  return (
    <div ref={wrapRef} className="relative flex min-h-0 w-full flex-1 flex-col">
      {composer && selectedRange && (
        <div className="pointer-events-none absolute top-2 right-3 z-20 flex justify-end">
          <button
            type="button"
            onClick={() => {
              composer.addQuote({
                text: selectedRange.text,
                filePath: path,
                startLine: selectedRange.startLine,
                endLine: selectedRange.endLine,
                language: resolvedLanguage,
              });
            }}
            className="pointer-events-auto inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-primary/30 bg-popover/95 px-2.5 text-[11px] font-medium text-primary shadow-md backdrop-blur-sm transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            <Plus className="size-3" />
            <span className="tabular-nums">
              {t("botsTheme.composer.quoteLinesToChat", {
                lines: lineLabel,
                defaultValue: "引用 {{lines}} 到输入框",
              })}
            </span>
          </button>
        </div>
      )}
      <Suspense fallback={fallback}>
        <MonacoEditor
          height={height}
          loading={t("common.loading")}
          language={resolvedLanguage}
          theme={isDark ? "vs-dark" : "light"}
          value={value}
          onChange={(v) => onChange(v ?? "")}
          onMount={handleMount}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            readOnly,
            wordWrap: "off",
            automaticLayout: true,
            tabSize: 2,
            renderWhitespace: "selection",
            fixedOverflowWidgets: true,
            scrollbar: {
              verticalScrollbarSize: 6,
              horizontalScrollbarSize: 6,
              useShadows: false,
            },
          }}
        />
      </Suspense>
    </div>
  );
}
