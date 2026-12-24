import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Badge, Button, Input, Separator, cn } from "@octop/ui";
import { message } from "@/utils/message";
import { KeyRound, Loader2 } from "lucide-react";
import { authApi } from "../../api/modules/auth";
import { preferencesApi } from "../../api/modules/preferences";
import { apiErrorMessage } from "../../utils/apiError";
import { applyUserLocale } from "../../utils/locale";
import { isSsoPopupMessage, openSsoPopup } from "../../utils/ssoPopup";
import { useCurrentUser, useSetCurrentUser } from "../../hooks/useCurrentUser";
import { useUserRole } from "../../hooks/useUserRole";
import ThemeSwitcher from "../../components/ThemeSwitcher";
import { ProfileAvatarPicker } from "../../pages/Admin/Users/ProfileAvatar";
import feishuIcon from "../../assets/channels/feishu.svg";
import dingtalkIcon from "../../assets/channels/dingtalk.svg";
import wecomIcon from "../../assets/channels/wecom.svg";
import type { LocalSettingsTab } from "../hooks/useBotsModalRoute";

const PaletteSwitcher = lazy(() => import("../../components/PaletteSwitcher"));
const AccountSecurityDrawer = lazy(
  () => import("../../components/AccountSecurityDrawer"),
);

const APP_OAUTH_KINDS = new Set(["feishu", "dingtalk", "wecom"]);

function oauthProviderIcon(kind: string): ReactNode {
  const src =
    kind === "feishu"
      ? feishuIcon
      : kind === "dingtalk"
      ? dingtalkIcon
      : kind === "wecom"
      ? wecomIcon
      : null;
  if (!src) return <KeyRound size={18} />;
  return <img src={src} alt="" width={20} height={20} draggable={false} />;
}

export default function AccountSettingsPane({
  tab,
}: {
  tab: LocalSettingsTab;
}) {
  const { t, i18n } = useTranslation();
  const user = useCurrentUser();
  const setUser = useSetCurrentUser();
  const role = useUserRole();
  const [saving, setSaving] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState(
    () => user?.display_name || "",
  );
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [ssoProviders, setSsoProviders] = useState<
    { kind: string; display_name: string; enabled: boolean }[]
  >([]);
  const [ssoBindingKind, setSsoBindingKind] = useState<string | null>(null);

  useEffect(() => {
    setDisplayNameDraft(user?.display_name || "");
    setDisplayNameError(null);
  }, [user?.display_name]);

  useEffect(() => {
    if (tab !== "account:profile") return;
    void authApi
      .me()
      .then((next) => setUser(next))
      .catch(() => undefined);
    void authApi
      .getOauthStatus()
      .then((status) =>
        setSsoProviders(status.providers.filter((item) => item.enabled)),
      )
      .catch(() => undefined);
  }, [setUser, tab]);

  useEffect(() => {
    if (tab !== "account:profile") return;
    const onMessage = (event: MessageEvent) => {
      if (!isSsoPopupMessage(event, window.location.origin)) return;
      setSsoBindingKind(null);
      if (!event.data.ok) {
        const code = event.data.error || "generic";
        message.error(
          t(`login.oidcError.${code}`, {
            defaultValue: t("login.oidcError.generic"),
          }),
        );
        return;
      }
      void authApi
        .me()
        .then((next) => {
          setUser(next);
          message.success(t("account.ssoBindSuccess"));
        })
        .catch(() => undefined);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setUser, t, tab]);

  if (tab === "account:security") {
    return (
      <Suspense
        fallback={
          <div className="py-12 text-center text-xs text-muted-foreground">
            {t("common.loading", "加载中…")}
          </div>
        }
      >
        <AccountSecurityDrawer open embedded onClose={() => undefined} />
      </Suspense>
    );
  }

  const currentLang = i18n.language?.startsWith("zh") ? "zh" : "en";

  const handleLocaleChange = (val: string) => {
    void preferencesApi
      .setLocale(val)
      .then(async (prefs) => {
        await applyUserLocale(prefs.locale);
        if (user) setUser({ ...user, locale: prefs.locale });
      })
      .catch((e) => {
        message.error(e instanceof Error ? e.message : String(e));
      });
  };

  if (tab === "account:appearance") {
    return (
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div>
              <h3 className="m-0 text-sm font-semibold text-foreground">
                {t("account.appearance", "外观主题")}
              </h3>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                {t(
                  "botsTheme.account.appearanceHint",
                  "在浅色、暗色或跟随系统之间切换",
                )}
              </p>
            </div>
            <ThemeSwitcher />
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3">
            <h3 className="m-0 text-sm font-semibold text-foreground">
              {t("account.palette", "主题色板")}
            </h3>
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              {t("account.paletteHint")}
            </p>
          </div>
          <Suspense fallback={<div className="h-10" aria-hidden />}>
            <PaletteSwitcher />
          </Suspense>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <div className="mb-3">
            <h3 className="m-0 text-sm font-semibold text-foreground">
              {t("account.language", "界面语言")}
            </h3>
            <p className="mt-1 mb-0 text-xs text-muted-foreground">
              {t("account.languageHint")}
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label={t("account.language", "界面语言")}
            className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/60 p-1"
          >
            {[
              { label: t("account.langZh"), value: "zh" },
              { label: t("account.langEn"), value: "en" },
            ].map((opt) => {
              const active = currentLang === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleLocaleChange(opt.value)}
                  className={cn(
                    "h-8 cursor-pointer rounded-md border-0 text-xs font-medium transition-colors",
                    active
                      ? "bg-background text-foreground shadow-xs"
                      : "bg-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // account:profile
  const displayName = user?.display_name || user?.username || "—";
  const roleLabel =
    role === "admin" ? t("account.roleAdmin") : t("account.roleUser");

  const bindableProviders = ssoProviders.filter((item) =>
    APP_OAUTH_KINDS.has(item.kind),
  );
  const linkedKinds = new Set(
    (user?.sso_identities ?? [])
      .map((item) => item.kind)
      .concat(user?.sso_kind ? [user.sso_kind] : []),
  );
  const canUnbindKind = (kind: string) =>
    linkedKinds.has(kind) &&
    (user?.has_password !== false || linkedKinds.size > 1);

  const ssoRows: { kind: string; display_name: string }[] = [];
  const seen = new Set<string>();
  for (const p of bindableProviders) {
    ssoRows.push({ kind: p.kind, display_name: p.display_name });
    seen.add(p.kind);
  }
  for (const kind of linkedKinds) {
    if (!APP_OAUTH_KINDS.has(kind) || seen.has(kind)) continue;
    ssoRows.push({ kind, display_name: "" });
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayNameDraft.trim();
    if (trimmed.length > 64) {
      setDisplayNameError(t("account.displayNameTooLong"));
      return;
    }
    setDisplayNameError(null);
    setSaving(true);
    try {
      const updated = await authApi.updateProfile(trimmed || null);
      setUser(updated);
      message.success(t("account.savedSuccess"));
    } catch (err) {
      message.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleBindOauth = async (kind: string) => {
    const popup = openSsoPopup();
    setSsoBindingKind(kind);
    try {
      const { authorization_url } = await authApi.startOauthBind(kind, "/chat");
      if (popup && !popup.closed) {
        popup.location.href = authorization_url;
        const timer = window.setInterval(() => {
          if (!popup || popup.closed) {
            window.clearInterval(timer);
            setSsoBindingKind(null);
          }
        }, 400);
      } else {
        popup?.close();
        message.error(t("account.ssoPopupBlocked"));
        setSsoBindingKind(null);
      }
    } catch (err) {
      popup?.close();
      message.error(apiErrorMessage(err, t("account.ssoBindFailed"), t));
      setSsoBindingKind(null);
    }
  };

  const handleUnbindOauth = async (kind: string) => {
    setSsoBindingKind(kind);
    try {
      const next = await authApi.unbindOauth(kind);
      setUser(next);
      message.success(t("account.ssoUnbindSuccess"));
    } catch (err) {
      message.error(apiErrorMessage(err, t("account.ssoUnbindFailed"), t));
    } finally {
      setSsoBindingKind(null);
    }
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-5">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-foreground">
              {displayName}
            </span>
            {user?.username && (
              <span className="text-xs text-muted-foreground">
                @{user.username}
              </span>
            )}
          </div>
          <Badge
            variant="secondary"
            className="rounded-md text-xs font-medium text-muted-foreground"
          >
            {roleLabel}
          </Badge>
        </div>

        <div className="mb-3">
          <h3 className="m-0 text-sm font-semibold text-foreground">
            {t("account.avatar")}
          </h3>
          <p className="mt-1 mb-0 text-xs text-muted-foreground">
            {t("account.avatarHint")}
          </p>
        </div>
        {user ? (
          <ProfileAvatarPicker
            kind="user"
            avatarUrl={user.avatar_url}
            icon={user.avatar_icon}
            onSelectIcon={async (icon) => {
              setUser({ ...user, avatar_icon: icon, avatar_url: null });
              try {
                setUser(await authApi.setAvatarIcon(icon));
              } catch (err) {
                message.error(
                  apiErrorMessage(err, t("experts.avatarUploadFailed"), t),
                );
                throw err;
              }
            }}
            onPick={async (file) => {
              try {
                const result = await authApi.uploadAvatar(file);
                setUser({ ...user, avatar_url: result.avatar_url });
              } catch (err) {
                message.error(
                  apiErrorMessage(err, t("experts.avatarUploadFailed"), t),
                );
                throw err;
              }
            }}
            onRemove={async () => {
              try {
                await authApi.deleteAvatar();
                setUser({ ...user, avatar_url: null });
              } catch (err) {
                message.error(
                  apiErrorMessage(err, t("experts.avatarRemoveFailed"), t),
                );
                throw err;
              }
            }}
          />
        ) : null}
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3">
          <h3 className="m-0 text-sm font-semibold text-foreground">
            {t("account.displayName")}
          </h3>
          <p className="mt-1 mb-0 text-xs text-muted-foreground">
            {t("account.displayNameHint")}
          </p>
        </div>
        <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3">
          <div>
            <Input
              value={displayNameDraft}
              onChange={(e) => {
                setDisplayNameDraft(e.target.value);
                if (displayNameError) setDisplayNameError(null);
              }}
              placeholder={t("account.displayNamePlaceholder")}
              maxLength={64}
            />
            {displayNameError && (
              <p className="mt-1 mb-0 text-xs text-destructive">
                {displayNameError}
              </p>
            )}
          </div>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={saving}>
              {saving && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              {t("common.save", "保存")}
            </Button>
          </div>
        </form>
      </section>

      {ssoRows.length > 0 && (
        <>
          <Separator className="my-0" />
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="mb-3">
              <h3 className="m-0 text-sm font-semibold text-foreground">
                {t("account.ssoTitle")}
              </h3>
              <p className="mt-1 mb-0 text-xs text-muted-foreground">
                {t("account.ssoHint")}
              </p>
            </div>
            <ul className="m-0 list-none overflow-hidden rounded-lg border border-border bg-background p-0">
              {ssoRows.map((provider) => {
                const name =
                  provider.display_name?.trim() ||
                  t(`login.providerKind.${provider.kind}`, {
                    defaultValue: provider.kind,
                  });
                const linked = linkedKinds.has(provider.kind);
                const busy = ssoBindingKind === provider.kind;
                return (
                  <li
                    key={provider.kind}
                    className="flex items-center gap-3 border-b border-border px-3.5 py-3 last:border-b-0"
                  >
                    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted">
                      {oauthProviderIcon(provider.kind)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-foreground">
                        {name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {linked
                          ? t("account.ssoStatusLinked")
                          : t("account.ssoStatusUnlinked")}
                      </div>
                    </div>
                    {linked ? (
                      canUnbindKind(provider.kind) ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={ssoBindingKind !== null}
                          onClick={() => void handleUnbindOauth(provider.kind)}
                        >
                          {busy && (
                            <Loader2 className="mr-1 size-3 animate-spin" />
                          )}
                          {t("account.ssoDisconnect")}
                        </Button>
                      ) : null
                    ) : (
                      <Button
                        size="sm"
                        disabled={ssoBindingKind !== null}
                        onClick={() => void handleBindOauth(provider.kind)}
                      >
                        {busy && (
                          <Loader2 className="mr-1 size-3 animate-spin" />
                        )}
                        {t("account.ssoConnect")}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
