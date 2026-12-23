const ZH = {
  title: "看板运行参数",
  subtitle: "配置后台调度器轮询频率与 SQLite 存储路径（优先级：环境变量 > 配置文件 > 默认值）。侧边栏分组、排序与权限已由 Octop 原生「自定义导航」和「角色权限」统一管理。",
  openBoard: "独立窗口打开",
  runtimeSection: "运行与存储参数",
  pollSeconds: "调度轮询间隔（OCTOP_BOARD_POLL_SECONDS，秒）",
  pollHelpHot: "保存后立即热更新调度器轮询频率（0.5 ~ 60 秒），无需重启。",
  pollHelpEnv: "当前已被环境变量 OCTOP_BOARD_POLL_SECONDS={{env}} 覆盖（优先级高于此处配置）。",
  dbPath: "SQLite 数据库路径（OCTOP_BOARD_DB）",
  dbPathPlaceholder: "留空使用默认路径：{{defaultPath}}",
  dbPathHelp: "留空默认存储在 {{defaultPath}}；修改后需重启 Octop 生效。",
  dbPathEnv: "当前已被环境变量 OCTOP_BOARD_DB={{env}} 覆盖（优先级高于此处配置）。",
  dbPathRestartWarn: "新数据库路径已保存，当前进程仍在使用 {{active}}，重启 Octop 后生效。",
  envOverrideTag: "环境变量覆盖",
  hotApplyTag: "即时生效",
  restartTag: "修改需重启",
  effectiveApp: "插件应用地址",
  effectiveMount: "独立页面路径",
  effectiveDb: "当前生效数据库",
  effectivePoll: "当前轮询间隔",
  configFile: "配置文件路径",
  save: "保存设置",
  resetDefaults: "恢复默认",
  saved: "设置已保存，调度轮询参数已即时生效",
  savedNeedRestart: "设置已保存（数据库路径变更需重启 Octop 后生效）",
  loadFailed: "无法读取 Octop Board 设置，请确认插件已加载。",
  saveFailed: "保存失败，请检查输入参数。",
};

const EN = {
  title: "Board Runtime Settings",
  subtitle: "Configure dispatcher polling and SQLite storage path (precedence: env > config file > default). Sidebar placement and access permissions are managed natively by Octop.",
  openBoard: "Open Standalone",
  runtimeSection: "Runtime & Storage",
  pollSeconds: "Dispatcher Poll Interval (OCTOP_BOARD_POLL_SECONDS, sec)",
  pollHelpHot: "Applied live immediately on save (0.5 - 60s), no restart required.",
  pollHelpEnv: "Overridden by environment variable OCTOP_BOARD_POLL_SECONDS={{env}} (takes precedence).",
  dbPath: "SQLite Database Path (OCTOP_BOARD_DB)",
  dbPathPlaceholder: "Leave empty for default: {{defaultPath}}",
  dbPathHelp: "Defaults to {{defaultPath}}. Restart Octop after changing.",
  dbPathEnv: "Overridden by environment variable OCTOP_BOARD_DB={{env}} (takes precedence).",
  dbPathRestartWarn: "New DB path saved, while this process is still using {{active}}. Restart Octop to apply.",
  envOverrideTag: "Env override",
  hotApplyTag: "Hot reload",
  restartTag: "Restart required",
  effectiveApp: "Plugin App Route",
  effectiveMount: "Standalone Path",
  effectiveDb: "Effective DB",
  effectivePoll: "Effective Poll",
  configFile: "Config File",
  save: "Save Settings",
  resetDefaults: "Reset Defaults",
  saved: "Settings saved; dispatcher poll interval updated immediately",
  savedNeedRestart: "Settings saved (restart Octop to apply database path change)",
  loadFailed: "Could not load Octop Board settings. Ensure the plugin is loaded.",
  saveFailed: "Failed to save settings. Please check your input.",
};

export const css = `
.octop-board-settings {
  margin: 16px 0 24px;
}
.octop-board-settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.octop-board-settings-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.octop-board-settings-sub {
  margin: 4px 0 0;
  color: var(--fn-text-tertiary, rgba(0,0,0,0.55));
  font-size: 13px;
  line-height: 1.5;
}
.octop-board-settings-section-title {
  margin: 12px 0 12px;
  font-size: 14px;
  font-weight: 600;
}
.octop-board-settings-label-row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.octop-board-settings-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 16px;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--fn-bg-subtle, rgba(127, 127, 127, 0.08));
  font-size: 12px;
  margin-bottom: 18px;
}
.octop-board-settings-meta-k {
  color: var(--fn-text-tertiary, rgba(0,0,0,0.55));
  margin-bottom: 2px;
}
.octop-board-settings-meta-v {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  word-break: break-all;
}
`;

function fmt(template, vars) {
  return String(template || "").replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars?.[k] ?? ""));
}

export function createSettingsPanel(host) {
  const React = host.React;
  const { useEffect, useState, createElement: h } = React;
  const { Alert, Button, Form, Input, InputNumber, Space, Spin, Tag } = host.ui;
  const msg = host.message;
  const dict = String(host.locale || "").toLowerCase().startsWith("zh") ? ZH : EN;

  function BoardSettingsPanel() {
    const [form] = Form.useForm();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const fetchSettings = async () => {
      const payload = await host.request();
      setData(payload);
      if (payload?.config) {
        form.setFieldsValue({
          poll_seconds: payload.config.poll_seconds,
          db_path: payload.config.db_path,
        });
      }
      return payload;
    };

    useEffect(() => {
      let alive = true;
      setLoading(true);
      setError("");
      fetchSettings()
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : dict.loadFailed);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
      return () => {
        alive = false;
      };
    }, []);

    const handleSave = async (values) => {
      setSaving(true);
      try {
        await host.request({
          method: "PUT",
          body: JSON.stringify({
            poll_seconds: values.poll_seconds,
            db_path: values.db_path ?? "",
          }),
        });
        const next = await fetchSettings();
        const needRestart = Boolean(next?.restart_required?.db_path);
        msg.success(needRestart ? dict.savedNeedRestart : dict.saved);
      } catch (err) {
        msg.error(err instanceof Error ? err.message : dict.saveFailed);
      } finally {
        setSaving(false);
      }
    };

    const handleResetDefaults = () => {
      form.setFieldsValue({
        db_path: "",
        poll_seconds: 3.0,
      });
    };

    if (loading) {
      return h("div", { style: { padding: "24px 0", textAlign: "center" } }, h(Spin, null));
    }
    if (error || !data) {
      return h(Alert, { type: "error", showIcon: true, message: error || dict.loadFailed });
    }

    const eff = data.effective || {};
    const env = data.env_overrides || {};
    const restart = data.restart_required || {};
    const cfg = data.config || {};

    return h(
      "section",
      { className: "octop-board-settings" },
      h(
        "div",
        { className: "octop-board-settings-header" },
        h(
          "div",
          null,
          h("h4", { className: "octop-board-settings-title" }, dict.title),
          h("p", { className: "octop-board-settings-sub" }, dict.subtitle),
        ),
        h(
          Button,
          {
            onClick: () => window.open(`${(eff.mounted_path || "/board").replace(/\/+$/, "")}/`, "_blank", "noopener,noreferrer"),
          },
          dict.openBoard,
        ),
      ),

      restart.db_path
        ? h(Alert, {
            style: { marginBottom: 12 },
            type: "warning",
            showIcon: true,
            message: fmt(dict.dbPathRestartWarn, {
              active: eff.active_db_path,
            }),
          })
        : null,

      h(
        Form,
        {
          form,
          layout: "vertical",
          initialValues: {
            poll_seconds: cfg.poll_seconds,
            db_path: cfg.db_path,
          },
          onFinish: handleSave,
        },
        h("div", { className: "octop-board-settings-section-title" }, dict.runtimeSection),

        h(
          Form.Item,
          {
            name: "poll_seconds",
            label: h(
              "span",
              { className: "octop-board-settings-label-row" },
              h("span", null, dict.pollSeconds),
              env.poll_seconds
                ? h(Tag, { color: "orange" }, `${dict.envOverrideTag}: ${env.poll_seconds}`)
                : h(Tag, { color: "green" }, dict.hotApplyTag),
            ),
            extra: env.poll_seconds
              ? fmt(dict.pollHelpEnv, { env: env.poll_seconds })
              : dict.pollHelpHot,
            rules: [{ required: true }],
          },
          h(InputNumber, { min: 0.5, max: 60, step: 0.5, style: { width: "100%", maxWidth: 220 } }),
        ),

        h(
          Form.Item,
          {
            name: "db_path",
            label: h(
              "span",
              { className: "octop-board-settings-label-row" },
              h("span", null, dict.dbPath),
              env.db_path
                ? h(Tag, { color: "orange" }, dict.envOverrideTag)
                : h(Tag, { color: "default" }, dict.restartTag),
            ),
            extra: env.db_path
              ? fmt(dict.dbPathEnv, { env: env.db_path })
              : fmt(dict.dbPathHelp, { defaultPath: eff.default_db_path || "~/.octop/board.db" }),
          },
          h(Input, {
            allowClear: true,
            maxLength: 512,
            placeholder: fmt(dict.dbPathPlaceholder, {
              defaultPath: eff.default_db_path || "~/.octop/board.db",
            }),
          }),
        ),

        h(
          "div",
          { className: "octop-board-settings-meta" },
          h(
            "div",
            null,
            h("div", { className: "octop-board-settings-meta-k" }, dict.effectiveApp),
            h("div", { className: "octop-board-settings-meta-v" }, "/apps/octop-board/board"),
          ),
          h(
            "div",
            null,
            h("div", { className: "octop-board-settings-meta-k" }, dict.effectiveMount),
            h("div", { className: "octop-board-settings-meta-v" }, `${(eff.mounted_path || "/board").replace(/\/+$/, "")}/`),
          ),
          h(
            "div",
            null,
            h("div", { className: "octop-board-settings-meta-k" }, dict.effectivePoll),
            h("div", { className: "octop-board-settings-meta-v" }, `${eff.active_poll_seconds ?? eff.poll_seconds ?? 3}s`),
          ),
          h(
            "div",
            null,
            h("div", { className: "octop-board-settings-meta-k" }, dict.effectiveDb),
            h("div", { className: "octop-board-settings-meta-v" }, eff.active_db_path || eff.db_path || ""),
          ),
          h(
            "div",
            null,
            h("div", { className: "octop-board-settings-meta-k" }, dict.configFile),
            h("div", { className: "octop-board-settings-meta-v" }, eff.config_path || ""),
          ),
        ),

        h(
          Space,
          null,
          h(Button, { type: "primary", htmlType: "submit", loading: saving }, dict.save),
          h(Button, { onClick: handleResetDefaults, disabled: saving }, dict.resetDefaults),
        ),
      ),
    );
  }

  return BoardSettingsPanel;
}
