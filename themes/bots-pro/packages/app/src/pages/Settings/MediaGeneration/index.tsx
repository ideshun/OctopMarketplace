import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Tooltip,
  Typography,
} from "@/ui";
import {
  Box,
  CheckCircle2,
  Images,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Video,
  Zap,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  OctopCard,
  OctopCardFlag,
  OctopCardFooter,
  OctopCardFooterRight,
  OctopCardFooterStart,
  OctopCardHeader,
  OctopCardHeaderActions,
  OctopCardHint,
  OctopCardIcon,
  OctopCardId,
  OctopCardName,
  OctopCardNameRow,
  OctopCardState,
  OctopCardTitleBlock,
} from "../../../components/OctopCard";

import {
  mediaGenerationApi,
  type MediaGenerationSettings,
  type MediaProviderInput,
  type MediaProviderName,
  type MediaProviderPreset,
  type MediaProviderSettings,
} from "../../../api/modules/mediaGeneration";
import { customProviderLogo, getProviderLogo } from "../../../assets/providers";
import { message } from "@/utils/message";

const ROUTE_FIELD_CLASS =
  "min-w-0 rounded-[10px] border border-border bg-[color-mix(in_srgb,var(--muted)_55%,transparent)] p-3.5";
const ROUTE_FIELD_LABEL_CLASS =
  "mb-[9px] flex items-center gap-[7px] text-[13px] font-semibold text-muted-foreground [&_svg]:text-muted-foreground";
const CATALOG_LOGO_CLASS = "block size-full object-contain";
const DETAIL_LIST_CLASS = "mx-4 mt-2.5 mb-3.5 flex min-w-0 flex-col gap-1.5";
const DETAIL_ROW_CLASS =
  "grid min-w-0 grid-cols-[76px_minmax(0,1fr)] items-center gap-2 max-md:grid-cols-[70px_minmax(0,1fr)]";
const DETAIL_LABEL_CLASS =
  "flex min-w-0 items-center gap-[5px] whitespace-nowrap text-xs text-muted-foreground [&_svg]:shrink-0";
const DETAIL_VALUE_CLASS =
  "min-w-0 truncate font-mono text-xs leading-[1.5] text-muted-foreground";
const ICON_BTN_CLASS =
  "!size-[30px] inline-flex items-center justify-center !rounded-md border border-input bg-card !p-0 text-muted-foreground transition-[background-color,color,border-color,box-shadow] duration-150 hover:enabled:border-[var(--border-strong)] hover:enabled:bg-muted hover:enabled:text-foreground hover:enabled:shadow-xs";

const { Text } = Typography;

export interface MediaProviderDraft extends MediaProviderSettings {
  api_key: string;
  clear_api_key?: boolean;
}

interface MediaGenerationDraft
  extends Omit<MediaGenerationSettings, "providers"> {
  providers: MediaProviderDraft[];
}

type ProviderModalMode = "create" | "edit";

interface ProviderFormValues {
  provider: MediaProviderName;
  display_name: string;
  base_url: string;
  api_key: string;
  clear_api_key?: boolean;
  image_enabled: boolean;
  video_enabled: boolean;
  three_d_enabled: boolean;
  image_model: string;
  video_model: string;
  three_d_model: string;
}

export function validateMediaBaseUrl(
  value: string,
  allowHttp: boolean,
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return false;
    return allowHttp
      ? parsed.protocol === "http:" || parsed.protocol === "https:"
      : parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function nextProviderId(
  provider: MediaProviderName,
  providers: MediaProviderDraft[],
): string {
  const ids = new Set(providers.map((item) => item.id));
  const base = `${provider}-default`;
  if (!ids.has(base)) return base;
  let suffix = 2;
  while (ids.has(`${provider}-${suffix}`)) suffix += 1;
  return `${provider}-${suffix}`;
}

/**
 * Ant Design hands back whatever a mounted input produced, so a string field
 * is only a string when its input was rendered. The image/video model inputs
 * unmount when their tool switch is off, which makes them absent from
 * ``validateFields()``; read every field defensively instead of calling
 * ``.trim()`` on a value the form never supplied.
 */
export function trimmedFormString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Build the provider draft a modal action (save, verify, test) should submit.
 *
 * ``validated`` holds the fields ``validateFields()`` returned — only the
 * currently mounted ones. ``stored`` is the whole form store, which also keeps
 * the preserved value of an unmounted field. The model inputs disappear from
 * the form when "启用生图工具"/"启用生视频工具" is switched off, and without
 * the fallback the model was read as ``undefined``, ``.trim()`` threw, and
 * every button in the modal silently did nothing.
 */
export function buildProviderDraft(
  editingProvider: MediaProviderDraft,
  validated: Partial<ProviderFormValues>,
  stored: Partial<ProviderFormValues>,
): MediaProviderDraft {
  const merged = { ...stored, ...validated };
  const apiKey = trimmedFormString(validated.api_key);
  return {
    ...editingProvider,
    ...validated,
    display_name: trimmedFormString(merged.display_name),
    base_url: trimmedFormString(merged.base_url),
    image_enabled:
      typeof merged.image_enabled === "boolean"
        ? merged.image_enabled
        : editingProvider.image_enabled,
    video_enabled:
      typeof merged.video_enabled === "boolean"
        ? merged.video_enabled
        : editingProvider.video_enabled,
    image_model: trimmedFormString(merged.image_model),
    video_model: trimmedFormString(merged.video_model),
    three_d_enabled:
      typeof merged.three_d_enabled === "boolean"
        ? merged.three_d_enabled
        : editingProvider.three_d_enabled,
    three_d_model: trimmedFormString(merged.three_d_model),
    api_key: apiKey,
    clear_api_key: !apiKey && Boolean(merged.clear_api_key),
  };
}

function providerInput(provider: MediaProviderDraft): MediaProviderInput {
  const apiKey = provider.api_key.trim();
  return {
    id: provider.id,
    provider: provider.provider,
    display_name: provider.display_name,
    enabled: provider.enabled,
    base_url: provider.base_url,
    image_enabled: provider.image_enabled,
    video_enabled: provider.video_enabled,
    three_d_enabled: provider.three_d_enabled,
    image_model: provider.image_model,
    video_model: provider.video_model,
    three_d_model: provider.three_d_model,
    image_models: provider.image_models ?? [],
    video_models: provider.video_models ?? [],
    three_d_models: provider.three_d_models ?? [],
    api_key: apiKey || null,
    clear_api_key: !apiKey && Boolean(provider.clear_api_key),
  };
}

function draftSettings(
  settings: MediaGenerationSettings,
): MediaGenerationDraft {
  return {
    ...settings,
    providers: settings.providers.map((provider) => ({
      ...provider,
      api_key: "",
      clear_api_key: false,
    })),
  };
}

export function providerRequiresApiKey(
  provider: MediaProviderName,
  preset?: MediaProviderPreset,
): boolean {
  if (preset && typeof preset.requires_api_key === "boolean") {
    return preset.requires_api_key;
  }
  return provider !== "openai-compatible";
}

function hasCredential(
  provider: MediaProviderDraft,
  presetMap?: Map<MediaProviderName, MediaProviderPreset>,
): boolean {
  const preset = presetMap?.get(provider.provider);
  if (!providerRequiresApiKey(provider.provider, preset)) {
    return true;
  }
  return provider.api_key_set || Boolean(provider.api_key.trim());
}

function normalizeRoutes(
  providers: MediaProviderDraft[],
  imageRoute: string | null,
  videoRoute: string | null,
  threeDRoute: string | null,
  presetMap?: Map<MediaProviderName, MediaProviderPreset>,
): Pick<
  MediaGenerationDraft,
  | "default_image_provider"
  | "default_video_provider"
  | "default_three_d_provider"
> {
  const imageProviders = providers.filter(
    (item) =>
      item.enabled && item.image_enabled && hasCredential(item, presetMap),
  );
  const videoProviders = providers.filter(
    (item) =>
      item.enabled && item.video_enabled && hasCredential(item, presetMap),
  );
  const threeDProviders = providers.filter(
    (item) =>
      item.enabled && item.three_d_enabled && hasCredential(item, presetMap),
  );
  return {
    default_image_provider: imageProviders.some(
      (item) => item.id === imageRoute,
    )
      ? imageRoute
      : imageProviders[0]?.id ?? null,
    default_video_provider: videoProviders.some(
      (item) => item.id === videoRoute,
    )
      ? videoRoute
      : videoProviders[0]?.id ?? null,
    default_three_d_provider: threeDProviders.some(
      (item) => item.id === threeDRoute,
    )
      ? threeDRoute
      : threeDProviders[0]?.id ?? null,
  };
}

function providerLogo(provider: MediaProviderName): string {
  return getProviderLogo(provider) ?? customProviderLogo;
}

interface ModelSelectorProps {
  id?: string;
  value?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  models: string[];
  placeholder?: string;
  customOptionLabel: (model: string) => string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  "aria-label"?: string;
}

/**
 * Searchable Select that always opens the full model list on click while still
 * letting users enter and pick an arbitrary custom model ID.
 */
function ModelSelector({
  id,
  value,
  onChange,
  onBlur,
  models,
  placeholder,
  customOptionLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
}: ModelSelectorProps) {
  const [search, setSearch] = useState("");
  const trimmedSearch = search.trim();
  const options = useMemo(() => {
    const items: Array<{ value: string; label: string }> = [];
    const seen = new Set<string>();
    for (const model of models) {
      if (!seen.has(model)) {
        seen.add(model);
        items.push({ value: model, label: model });
      }
    }
    if (value && !seen.has(value)) {
      seen.add(value);
      items.unshift({ value, label: value });
    }
    if (trimmedSearch && !seen.has(trimmedSearch)) {
      items.unshift({
        value: trimmedSearch,
        label: customOptionLabel(trimmedSearch),
      });
    }
    return items;
  }, [models, value, trimmedSearch, customOptionLabel]);

  return (
    <Select
      id={id}
      showSearch
      allowClear
      style={{ width: "100%" }}
      value={value || undefined}
      options={options}
      placeholder={placeholder}
      optionFilterProp="value"
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      aria-label={ariaLabel}
      filterOption={(input, option) =>
        String(option?.value ?? "")
          .toLowerCase()
          .includes(input.trim().toLowerCase())
      }
      onSearch={setSearch}
      onBlur={onBlur}
      onChange={(next) => {
        setSearch("");
        onChange?.(next ?? "");
      }}
      onDropdownVisibleChange={(open) => {
        if (!open) setSearch("");
      }}
    />
  );
}

export function MediaGenerationSettingsPanel() {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  const [form] = Form.useForm<ProviderFormValues>();
  const [config, setConfig] = useState<MediaGenerationDraft | null>(null);
  const [presets, setPresets] = useState<MediaProviderPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const isSaving = savingAction !== null;
  const [testing, setTesting] = useState<string | null>(null);
  const [modalTestStatus, setModalTestStatus] = useState<{
    kind: "credentials" | "image" | "video" | "3d";
    state: "running" | "success" | "error";
    message: string;
    elapsedMs?: number;
  } | null>(null);
  const modalSessionRef = useRef(0);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<{
    image_models: string[];
    video_models: string[];
    three_d_models: string[];
  } | null>(null);
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [providerModalMode, setProviderModalMode] =
    useState<ProviderModalMode>("create");
  const [editingProvider, setEditingProvider] =
    useState<MediaProviderDraft | null>(null);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, providerPresets] = await Promise.all([
        mediaGenerationApi.get(),
        mediaGenerationApi.getPresets(),
      ]);
      setConfig(draftSettings(settings));
      setPresets(providerPresets);
    } catch (err) {
      message.error(t("mediaGeneration.loadError"));
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const presetMap = useMemo(
    () => new Map(presets.map((preset) => [preset.provider, preset])),
    [presets],
  );

  const persist = useCallback(
    async (next: MediaGenerationDraft, action: string): Promise<boolean> => {
      setSavingAction(action);
      try {
        const saved = await mediaGenerationApi.save({
          enabled: next.enabled,
          providers: next.providers.map(providerInput),
          default_image_provider: next.default_image_provider,
          default_video_provider: next.default_video_provider,
          default_three_d_provider: next.default_three_d_provider,
        });
        setConfig(draftSettings(saved));
        message.success(t("mediaGeneration.saved"));
        return true;
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : t("mediaGeneration.saveFailed"),
        );
        return false;
      } finally {
        setSavingAction(null);
      }
    },
    [t],
  );

  const presetDisplayName = useCallback(
    (preset: MediaProviderPreset): string =>
      preset.provider === "openai-compatible"
        ? t("mediaGeneration.openaiCompatibleName")
        : preset.display_name,
    [t],
  );

  const makeProvider = useCallback(
    (providerName: MediaProviderName): MediaProviderDraft | null => {
      if (!config) return null;
      const preset = presetMap.get(providerName);
      if (!preset) return null;
      const supportsThreeD = preset.three_d_models.length > 0;
      return {
        id: nextProviderId(providerName, config.providers),
        provider: providerName,
        display_name: presetDisplayName(preset),
        enabled: true,
        base_url: preset.base_url,
        image_enabled: preset.image_models.length > 0,
        video_enabled: preset.video_models.length > 0,
        three_d_enabled: supportsThreeD,
        image_model: preset.image_models[0] || "",
        video_model: preset.video_models[0] || "",
        three_d_model: preset.three_d_models[0] || "",
        image_models: [],
        video_models: [],
        three_d_models: [],
        api_key_set: false,
        configured: false,
        api_key: "",
        clear_api_key: false,
      };
    },
    [config, presetDisplayName, presetMap],
  );

  const openProviderModal = (
    mode: ProviderModalMode,
    provider: MediaProviderDraft,
  ) => {
    modalSessionRef.current += 1;
    setModalTestStatus(null);
    setProviderModalMode(mode);
    setEditingProvider(provider);
    const savedImageModels = provider.image_models ?? [];
    const savedVideoModels = provider.video_models ?? [];
    const savedThreeDModels = provider.three_d_models ?? [];
    const hasSavedModels =
      savedImageModels.length > 0 ||
      savedVideoModels.length > 0 ||
      savedThreeDModels.length > 0;
    setFetchedModels(
      hasSavedModels
        ? {
            image_models: savedImageModels,
            video_models: savedVideoModels,
            three_d_models: savedThreeDModels,
          }
        : null,
    );
    form.setFieldsValue({
      provider: provider.provider,
      display_name: provider.display_name,
      base_url: provider.base_url,
      api_key: "",
      clear_api_key: false,
      image_enabled: provider.image_enabled,
      video_enabled: provider.video_enabled,
      three_d_enabled: provider.three_d_enabled,
      image_model: provider.image_model,
      video_model: provider.video_model,
      three_d_model: provider.three_d_model,
    });
    setProviderModalOpen(true);
  };

  const openCreateModal = (providerName: MediaProviderName = "volcengine") => {
    const provider = makeProvider(providerName);
    if (provider) openProviderModal("create", provider);
  };

  const handleProviderTypeChange = (providerName: MediaProviderName) => {
    const next = makeProvider(providerName);
    if (!next) return;
    modalSessionRef.current += 1;
    setModalTestStatus(null);
    setEditingProvider(next);
    setFetchedModels(null);
    form.setFieldsValue({
      provider: next.provider,
      display_name: next.display_name,
      base_url: next.base_url,
      clear_api_key: false,
      image_enabled: next.image_enabled,
      video_enabled: next.video_enabled,
      three_d_enabled: next.three_d_enabled,
      image_model: next.image_model,
      video_model: next.video_model,
      three_d_model: next.three_d_model,
    });
  };

  const providerFromForm = async (
    fields?: Array<keyof ProviderFormValues>,
  ): Promise<MediaProviderDraft | null> => {
    if (!editingProvider) return null;
    try {
      const values = fields
        ? await form.validateFields(fields)
        : await form.validateFields();
      // `validateFields()` only covers mounted fields, and the model inputs
      // unmount when their tool switch is off. Read the preserved store values
      // back in so a disabled tool keeps the model it was configured with.
      const stored = form.getFieldsValue(true) as Partial<ProviderFormValues>;
      return buildProviderDraft(editingProvider, values, stored);
    } catch (err) {
      if (
        err &&
        typeof err === "object" &&
        "errorFields" in err &&
        Array.isArray(err.errorFields) &&
        err.errorFields.length > 0
      ) {
        const firstField = (
          err.errorFields[0] as { name?: Array<string | number> }
        ).name;
        if (firstField?.length) {
          form.scrollToField(firstField);
        }
      }
      return null;
    }
  };

  const handleSaveProvider = async () => {
    if (!config) return;
    const provider = await providerFromForm();
    if (!provider) return;
    const providerWithModels: MediaProviderDraft = fetchedModels
      ? {
          ...provider,
          image_models: fetchedModels.image_models,
          video_models: fetchedModels.video_models,
          three_d_models: fetchedModels.three_d_models,
        }
      : provider;
    const providers =
      providerModalMode === "create"
        ? [...config.providers, providerWithModels]
        : config.providers.map((item) =>
            item.id === providerWithModels.id ? providerWithModels : item,
          );
    const routes = normalizeRoutes(
      providers,
      config.default_image_provider,
      config.default_video_provider,
      config.default_three_d_provider,
      presetMap,
    );
    if (await persist({ ...config, providers, ...routes }, "provider")) {
      setProviderModalOpen(false);
    }
  };

  const handleTest = async (
    provider: MediaProviderDraft,
    kind: "credentials" | "image" | "video" | "3d",
    options?: { trackInModal?: boolean },
  ) => {
    const testId = `${provider.id}:${kind}`;
    const trackInModal = Boolean(options?.trackInModal);
    const sessionId = modalSessionRef.current;
    const startedAt = Date.now();
    setTesting(testId);
    if (trackInModal) {
      setModalTestStatus({
        kind,
        state: "running",
        message: t(
          kind === "credentials"
            ? "mediaGeneration.testRunningCredentials"
            : "mediaGeneration.testRunningModel",
        ),
      });
    }
    try {
      const result = await mediaGenerationApi.test({
        kind,
        provider: providerInput(provider),
      });
      const elapsedMs = Date.now() - startedAt;
      if (!result.ok) {
        const errorText = result.error || t("mediaGeneration.testFailed");
        message.error(errorText);
        if (trackInModal && modalSessionRef.current === sessionId) {
          setModalTestStatus({
            kind,
            state: "error",
            message: errorText,
            elapsedMs,
          });
        }
        return;
      }
      const successText = t(
        kind === "credentials"
          ? "mediaGeneration.testSuccess"
          : kind === "image"
          ? "mediaGeneration.imageTestSuccess"
          : kind === "video"
          ? "mediaGeneration.videoTestSuccess"
          : "mediaGeneration.threeDTestSuccess",
      );
      message.success(successText);
      if (trackInModal && modalSessionRef.current === sessionId) {
        setModalTestStatus({
          kind,
          state: "success",
          message: successText,
          elapsedMs,
        });
      }
    } catch (err) {
      const elapsedMs = Date.now() - startedAt;
      const errorText =
        err instanceof Error ? err.message : t("mediaGeneration.testFailed");
      message.error(errorText);
      if (trackInModal && modalSessionRef.current === sessionId) {
        setModalTestStatus({
          kind,
          state: "error",
          message: errorText,
          elapsedMs,
        });
      }
    } finally {
      setTesting(null);
    }
  };

  const handleModalTest = async (
    kind: "credentials" | "image" | "video" | "3d",
  ) => {
    const fields: Array<keyof ProviderFormValues> = [
      "display_name",
      "base_url",
      "api_key",
    ];
    if (kind === "image") fields.push("image_model");
    if (kind === "video") fields.push("video_model");
    if (kind === "3d") fields.push("three_d_model");
    const provider = await providerFromForm(fields);
    if (provider) await handleTest(provider, kind, { trackInModal: true });
  };

  const handleFetchModels = async () => {
    const provider = await providerFromForm([
      "display_name",
      "base_url",
      "api_key",
    ]);
    if (!provider) return;
    setFetchingModels(true);
    try {
      const result = await mediaGenerationApi.fetchModels(
        providerInput(provider),
      );
      if (!result.ok) {
        message.error(result.error || t("mediaGeneration.fetchModelsFailed"));
        return;
      }
      setFetchedModels({
        image_models: result.image_models,
        video_models: result.video_models,
        three_d_models: result.three_d_models,
      });
      if (result.three_d_models.length > 0) {
        message.success(
          t("mediaGeneration.fetchModelsSuccess", {
            imageCount: result.image_models.length,
            videoCount: result.video_models.length,
            threeDCount: result.three_d_models.length,
          }),
        );
      } else {
        message.success(
          t("mediaGeneration.fetchModelsSuccessNo3d", {
            imageCount: result.image_models.length,
            videoCount: result.video_models.length,
          }),
        );
      }
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : t("mediaGeneration.fetchModelsFailed"),
      );
    } finally {
      setFetchingModels(false);
    }
  };

  const handleToggleProvider = async (providerId: string, enabled: boolean) => {
    if (!config) return;
    const providers = config.providers.map((item) =>
      item.id === providerId ? { ...item, enabled } : item,
    );
    const routes = normalizeRoutes(
      providers,
      config.default_image_provider,
      config.default_video_provider,
      config.default_three_d_provider,
      presetMap,
    );
    await persist({ ...config, providers, ...routes }, `toggle:${providerId}`);
  };

  const handleDeleteProvider = (provider: MediaProviderDraft) => {
    if (!config) return;
    modal.confirm({
      title: t("mediaGeneration.deleteProviderTitle"),
      content: t("mediaGeneration.deleteProviderConfirm", {
        name: provider.display_name,
      }),
      okText: t("common.delete"),
      okButtonProps: { danger: true },
      cancelText: t("common.cancel"),
      onOk: async () => {
        const providers = config.providers.filter(
          (item) => item.id !== provider.id,
        );
        const routes = normalizeRoutes(
          providers,
          config.default_image_provider,
          config.default_video_provider,
          config.default_three_d_provider,
          presetMap,
        );
        await persist(
          { ...config, providers, ...routes },
          `delete:${provider.id}`,
        );
      },
    });
  };

  const configuredTypes = new Set(
    config?.providers.map((provider) => provider.provider) ?? [],
  );
  const unconfiguredPresets = presets.filter(
    (preset) => !configuredTypes.has(preset.provider),
  );
  const imageRoutes =
    config?.providers
      .filter((provider) => provider.enabled && provider.image_enabled)
      .map((provider) => ({
        value: provider.id,
        label: `${provider.display_name} · ${provider.image_model}`,
      })) ?? [];
  const videoRoutes =
    config?.providers
      .filter((provider) => provider.enabled && provider.video_enabled)
      .map((provider) => ({
        value: provider.id,
        label: `${provider.display_name} · ${provider.video_model}`,
      })) ?? [];
  const threeDRoutes =
    config?.providers
      .filter((provider) => provider.enabled && provider.three_d_enabled)
      .map((provider) => ({
        value: provider.id,
        label: `${provider.display_name} · ${provider.three_d_model}`,
      })) ?? [];

  const modalPreset = editingProvider
    ? presetMap.get(editingProvider.provider)
    : undefined;
  const modalImageModels =
    fetchedModels?.image_models ?? modalPreset?.image_models ?? [];
  const modalVideoModels =
    fetchedModels?.video_models ?? modalPreset?.video_models ?? [];
  const modalThreeDModels =
    fetchedModels?.three_d_models ?? modalPreset?.three_d_models ?? [];
  const modalSupportsThreeD = (modalPreset?.three_d_models.length ?? 0) > 0;
  const modalRequiresApiKey = editingProvider
    ? providerRequiresApiKey(editingProvider.provider, modalPreset)
    : true;
  const modalAllowHttp =
    modalPreset?.allow_http ??
    editingProvider?.provider === "openai-compatible";
  const watchedApiKey = Form.useWatch("api_key", form) ?? "";
  const watchedClearApiKey = Boolean(Form.useWatch("clear_api_key", form));
  const modalHasKey = editingProvider
    ? !modalRequiresApiKey ||
      editingProvider.api_key_set ||
      Boolean(watchedApiKey.trim())
    : false;
  const modalImageEnabled = Form.useWatch("image_enabled", form) ?? true;
  const modalVideoEnabled = Form.useWatch("video_enabled", form) ?? true;
  const modalThreeDEnabled = Form.useWatch("three_d_enabled", form) ?? false;

  if (loading || !config) {
    return <Text type="secondary">{t("mediaGeneration.loading")}</Text>;
  }

  return (
    <>
      <Card className="mb-7 overflow-hidden rounded-lg border border-border bg-[radial-gradient(circle_at_100%_0,color-mix(in_srgb,var(--primary)_7%,transparent),transparent_38%),var(--background)]">
        <div className="mb-[18px] flex items-start justify-between gap-5 max-md:flex-col max-md:gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-[38px] shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
              <Images size={19} />
            </span>
            <div>
              <h2 className="m-0 text-[18px] leading-[1.4] font-[650] text-foreground">
                {t("mediaGeneration.routingTitle")}
              </h2>
              <p className="mt-[3px] mb-0 max-w-[720px] text-[13px] leading-[1.6] text-muted-foreground">
                {t("mediaGeneration.routingDescription")}
              </p>
            </div>
          </div>
          <label className="flex min-h-[38px] shrink-0 items-center gap-2 text-[13px] whitespace-nowrap text-muted-foreground max-md:min-h-0">
            <Switch
              size="small"
              checked={config.enabled}
              onChange={(enabled) => setConfig({ ...config, enabled })}
            />
            <span>{t("mediaGeneration.enable")}</span>
          </label>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 max-md:grid-cols-1">
          <div className={ROUTE_FIELD_CLASS}>
            <div className={ROUTE_FIELD_LABEL_CLASS}>
              <Images size={14} />
              <span>{t("mediaGeneration.defaultImageRoute")}</span>
            </div>
            <Select
              allowClear
              style={{ width: "100%" }}
              value={config.default_image_provider}
              options={imageRoutes}
              placeholder={t("mediaGeneration.selectDefaultImageRoute")}
              onChange={(value) =>
                setConfig({
                  ...config,
                  default_image_provider: value || null,
                })
              }
            />
          </div>
          <div className={ROUTE_FIELD_CLASS}>
            <div className={ROUTE_FIELD_LABEL_CLASS}>
              <Video size={14} />
              <span>{t("mediaGeneration.defaultVideoRoute")}</span>
            </div>
            <Select
              allowClear
              style={{ width: "100%" }}
              value={config.default_video_provider}
              options={videoRoutes}
              placeholder={t("mediaGeneration.selectDefaultVideoRoute")}
              onChange={(value) =>
                setConfig({
                  ...config,
                  default_video_provider: value || null,
                })
              }
            />
          </div>
          <div className={ROUTE_FIELD_CLASS}>
            <div className={ROUTE_FIELD_LABEL_CLASS}>
              <Box size={14} />
              <span>{t("mediaGeneration.defaultThreeDRoute")}</span>
            </div>
            <Select
              allowClear
              style={{ width: "100%" }}
              value={config.default_three_d_provider}
              options={threeDRoutes}
              placeholder={t("mediaGeneration.selectDefaultThreeDRoute")}
              onChange={(value) =>
                setConfig({
                  ...config,
                  default_three_d_provider: value || null,
                })
              }
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-end gap-2 max-md:justify-stretch max-md:[&>button]:flex-1">
          <Button
            icon={<RefreshCw size={14} />}
            onClick={() => void fetchConfig()}
          >
            {t("common.refresh")}
          </Button>
          <Button
            type="primary"
            loading={savingAction === "routing"}
            disabled={isSaving && savingAction !== "routing"}
            onClick={() => void persist(config, "routing")}
          >
            {t("mediaGeneration.saveRouting")}
          </Button>
        </div>
      </Card>

      <div className="mb-3.5 flex items-start justify-between gap-5 max-md:flex-col max-md:gap-3 max-md:[&>button]:w-full">
        <div>
          <h2 className="m-0 text-[18px] leading-[1.45] font-[650] text-foreground">
            {t("mediaGeneration.providerSectionTitle")}
          </h2>
          <p className="mt-[3px] mb-0 max-w-[760px] text-[13px] leading-[1.6] text-muted-foreground">
            {t("mediaGeneration.providerSectionDescription")}
          </p>
        </div>
        <Button icon={<Plus size={14} />} onClick={() => openCreateModal()}>
          {t("mediaGeneration.addProvider")}
        </Button>
      </div>

      {config.providers.length === 0 && unconfiguredPresets.length === 0 ? (
        <Empty description={t("mediaGeneration.noProviders")} />
      ) : (
        <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-3 gap-y-4 [&>*]:min-w-0 max-[640px]:grid-cols-[minmax(0,1fr)] max-[640px]:gap-3">
          {config.providers.map((provider) => {
            const requiresKey = providerRequiresApiKey(
              provider.provider,
              presetMap.get(provider.provider),
            );
            const statusReady = !requiresKey || provider.api_key_set;
            const logo = providerLogo(provider.provider);
            return (
              <OctopCard
                key={provider.id}
                clickable
                onClick={() => openProviderModal("edit", provider)}
                style={{ opacity: provider.enabled ? 1 : 0.65 }}
              >
                <OctopCardHeader>
                  <OctopCardIcon style={{ background: "transparent" }}>
                    <img
                      src={logo}
                      alt={provider.display_name}
                      className={CATALOG_LOGO_CLASS}
                    />
                  </OctopCardIcon>
                  <OctopCardTitleBlock>
                    <OctopCardNameRow>
                      <OctopCardName>{provider.display_name}</OctopCardName>
                      <OctopCardState
                        style={
                          statusReady
                            ? {
                                color: "#52c41a",
                                background: "rgba(82, 196, 26, 0.12)",
                              }
                            : {
                                color: "#8c8c8c",
                                background: "rgba(140, 140, 140, 0.12)",
                              }
                        }
                      >
                        {t(
                          provider.api_key_set
                            ? "mediaGeneration.authorized"
                            : statusReady
                            ? "mediaGeneration.configured"
                            : "mediaGeneration.unauthorized",
                        )}
                      </OctopCardState>
                    </OctopCardNameRow>
                    <OctopCardId
                      value={provider.id}
                      label={t("mediaGeneration.routeId")}
                    />
                  </OctopCardTitleBlock>
                  <OctopCardHeaderActions
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Switch
                      size="small"
                      checked={provider.enabled}
                      loading={savingAction === `toggle:${provider.id}`}
                      disabled={
                        isSaving && savingAction !== `toggle:${provider.id}`
                      }
                      onChange={(enabled) =>
                        void handleToggleProvider(provider.id, enabled)
                      }
                    />
                  </OctopCardHeaderActions>
                </OctopCardHeader>

                <div className={DETAIL_LIST_CLASS}>
                  <div className={DETAIL_ROW_CLASS}>
                    <span className={DETAIL_LABEL_CLASS}>Base URL</span>
                    <span
                      className={DETAIL_VALUE_CLASS}
                      title={provider.base_url}
                    >
                      {provider.base_url}
                    </span>
                  </div>
                  {provider.image_enabled && (
                    <div className={DETAIL_ROW_CLASS}>
                      <span className={DETAIL_LABEL_CLASS}>
                        <Images size={13} />
                        {t("mediaGeneration.image")}
                      </span>
                      <span
                        className={DETAIL_VALUE_CLASS}
                        title={provider.image_model}
                      >
                        {provider.image_model}
                      </span>
                    </div>
                  )}
                  {provider.video_enabled && (
                    <div className={DETAIL_ROW_CLASS}>
                      <span className={DETAIL_LABEL_CLASS}>
                        <Video size={13} />
                        {t("mediaGeneration.video")}
                      </span>
                      <span
                        className={DETAIL_VALUE_CLASS}
                        title={provider.video_model}
                      >
                        {provider.video_model}
                      </span>
                    </div>
                  )}
                  {provider.three_d_enabled && (
                    <div className={DETAIL_ROW_CLASS}>
                      <span className={DETAIL_LABEL_CLASS}>
                        <Box size={13} />
                        {t("mediaGeneration.threeD")}
                      </span>
                      <span
                        className={DETAIL_VALUE_CLASS}
                        title={provider.three_d_model}
                      >
                        {provider.three_d_model}
                      </span>
                    </div>
                  )}
                </div>

                <OctopCardFooter>
                  <OctopCardFooterStart>
                    <span className="text-xs whitespace-nowrap text-muted-foreground">
                      {t(
                        provider.enabled
                          ? "mediaGeneration.enabledStatus"
                          : "mediaGeneration.disabledStatus",
                      )}
                    </span>
                  </OctopCardFooterStart>
                  <OctopCardFooterRight>
                    <Tooltip title={t("mediaGeneration.testCredentials")}>
                      <Button
                        type="text"
                        size="small"
                        className={ICON_BTN_CLASS}
                        icon={<Zap size={14} />}
                        loading={testing === `${provider.id}:credentials`}
                        disabled={!statusReady}
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleTest(provider, "credentials");
                        }}
                      />
                    </Tooltip>
                    <Tooltip title={t("mediaGeneration.editProvider")}>
                      <Button
                        type="text"
                        size="small"
                        className={ICON_BTN_CLASS}
                        icon={<Pencil size={14} />}
                        onClick={(event) => {
                          event.stopPropagation();
                          openProviderModal("edit", provider);
                        }}
                      />
                    </Tooltip>
                    <Tooltip title={t("common.delete")}>
                      <Button
                        danger
                        type="text"
                        size="small"
                        className={ICON_BTN_CLASS}
                        icon={<Trash2 size={14} />}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleDeleteProvider(provider);
                        }}
                      />
                    </Tooltip>
                  </OctopCardFooterRight>
                </OctopCardFooter>
              </OctopCard>
            );
          })}

          {unconfiguredPresets.map((preset) => {
            const label = presetDisplayName(preset);
            return (
              <OctopCard
                key={`preset-${preset.provider}`}
                clickable
                onClick={() => openCreateModal(preset.provider)}
              >
                <OctopCardHeader>
                  <OctopCardIcon style={{ background: "transparent" }}>
                    <img
                      src={providerLogo(preset.provider)}
                      alt={label}
                      className={CATALOG_LOGO_CLASS}
                    />
                  </OctopCardIcon>
                  <OctopCardTitleBlock>
                    <OctopCardNameRow>
                      <OctopCardName>{label}</OctopCardName>
                      <OctopCardState
                        style={{
                          color: "#fa8c16",
                          background: "rgba(250, 140, 22, 0.12)",
                        }}
                      >
                        {t("mediaGeneration.notConfigured")}
                      </OctopCardState>
                    </OctopCardNameRow>
                    <OctopCardId
                      value={preset.provider}
                      label={t("mediaGeneration.providerType")}
                      copyable={false}
                    />
                  </OctopCardTitleBlock>
                  <OctopCardHeaderActions>
                    <OctopCardFlag>{t("mediaGeneration.preset")}</OctopCardFlag>
                  </OctopCardHeaderActions>
                </OctopCardHeader>
                <div className={DETAIL_LIST_CLASS}>
                  <div className={DETAIL_ROW_CLASS}>
                    <span className={DETAIL_LABEL_CLASS}>Base URL</span>
                    <span
                      className={DETAIL_VALUE_CLASS}
                      title={preset.base_url}
                    >
                      {preset.base_url}
                    </span>
                  </div>
                  <div className={DETAIL_ROW_CLASS}>
                    <span className={DETAIL_LABEL_CLASS}>
                      <Images size={13} />
                      {t("mediaGeneration.image")}
                    </span>
                    <span
                      className={DETAIL_VALUE_CLASS}
                      title={preset.image_models[0]}
                    >
                      {preset.image_models[0]}
                    </span>
                  </div>
                  <div className={DETAIL_ROW_CLASS}>
                    <span className={DETAIL_LABEL_CLASS}>
                      <Video size={13} />
                      {t("mediaGeneration.video")}
                    </span>
                    <span
                      className={DETAIL_VALUE_CLASS}
                      title={
                        preset.video_models[0] ||
                        t("mediaGeneration.customModelCardValue")
                      }
                    >
                      {preset.video_models[0] ||
                        t("mediaGeneration.customModelCardValue")}
                    </span>
                  </div>
                  {preset.three_d_models.length > 0 && (
                    <div className={DETAIL_ROW_CLASS}>
                      <span className={DETAIL_LABEL_CLASS}>
                        <Box size={13} />
                        {t("mediaGeneration.threeD")}
                      </span>
                      <span
                        className={DETAIL_VALUE_CLASS}
                        title={preset.three_d_models[0]}
                      >
                        {preset.three_d_models[0]}
                      </span>
                    </div>
                  )}
                </div>
                <OctopCardFooter>
                  <OctopCardFooterStart>
                    <OctopCardHint>
                      {t("mediaGeneration.setupProvider")}
                    </OctopCardHint>
                  </OctopCardFooterStart>
                </OctopCardFooter>
              </OctopCard>
            );
          })}
        </div>
      )}

      <Modal
        title={t(
          providerModalMode === "create"
            ? "mediaGeneration.addProvider"
            : "mediaGeneration.editProvider",
        )}
        open={providerModalOpen}
        onCancel={() => setProviderModalOpen(false)}
        width={640}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button onClick={() => setProviderModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="primary"
              loading={savingAction === "provider"}
              disabled={isSaving && savingAction !== "provider"}
              onClick={() => void handleSaveProvider()}
            >
              {t("common.save")}
            </Button>
          </div>
        }
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          {providerModalMode === "create" && (
            <Form.Item
              name="provider"
              label={t("mediaGeneration.providerType")}
              rules={[
                {
                  required: true,
                  message: t("mediaGeneration.providerTypeRequired"),
                },
              ]}
            >
              <Select
                options={presets.map((preset) => ({
                  value: preset.provider,
                  label: presetDisplayName(preset),
                }))}
                onChange={handleProviderTypeChange}
              />
            </Form.Item>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "0 16px",
            }}
          >
            <Form.Item label={t("mediaGeneration.instanceId")}>
              <Input value={editingProvider?.id} disabled />
            </Form.Item>
            <Form.Item
              name="display_name"
              label={t("mediaGeneration.displayName")}
              rules={[
                {
                  required: true,
                  whitespace: true,
                  message: t("mediaGeneration.displayNameRequired"),
                },
              ]}
            >
              <Input />
            </Form.Item>
          </div>

          <Form.Item
            name="base_url"
            label={t("mediaGeneration.baseUrl")}
            extra={
              modalAllowHttp ? t("mediaGeneration.baseUrlSelfHostedHint") : null
            }
            rules={[
              {
                required: true,
                validator: async (_, value: string) => {
                  if (validateMediaBaseUrl(value ?? "", modalAllowHttp)) {
                    return;
                  }
                  throw new Error(
                    t(
                      modalAllowHttp
                        ? "mediaGeneration.baseUrlInvalidHttp"
                        : "mediaGeneration.baseUrlInvalidHttps",
                    ),
                  );
                },
              },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="api_key"
            label={t("mediaGeneration.apiKey")}
            extra={
              editingProvider?.api_key_set ? (
                <Space direction="vertical" size={4}>
                  <Text type="secondary">
                    <CheckCircle2 size={12} style={{ marginRight: 4 }} />
                    {t("mediaGeneration.apiKeySet")}
                  </Text>
                  {!modalRequiresApiKey && (
                    <Form.Item
                      name="clear_api_key"
                      valuePropName="checked"
                      noStyle
                    >
                      <Checkbox>
                        {t("mediaGeneration.clearStoredApiKey")}
                      </Checkbox>
                    </Form.Item>
                  )}
                </Space>
              ) : null
            }
            rules={[
              {
                validator: async (_, value: string) => {
                  if (
                    !modalRequiresApiKey ||
                    editingProvider?.api_key_set ||
                    value?.trim()
                  ) {
                    return;
                  }
                  throw new Error(t("mediaGeneration.apiKeyRequired"));
                },
              },
            ]}
          >
            <Input.Password
              autoComplete="new-password"
              placeholder={
                editingProvider?.api_key_set && !watchedClearApiKey
                  ? t("mediaGeneration.apiKeyKeepPlaceholder")
                  : modalRequiresApiKey
                  ? t("mediaGeneration.apiKeyPlaceholder")
                  : t("mediaGeneration.apiKeyOptionalPlaceholder")
              }
            />
          </Form.Item>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
            }}
          >
            <Card size="small">
              <Space style={{ width: "100%", justifyContent: "space-between" }}>
                <Text strong>{t("mediaGeneration.enableImage")}</Text>
                <Form.Item name="image_enabled" valuePropName="checked" noStyle>
                  <Switch size="small" />
                </Form.Item>
              </Space>
              {modalImageEnabled && (
                <Form.Item
                  name="image_model"
                  label={
                    <span>
                      {t("mediaGeneration.imageModel")}{" "}
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        ({modalImageModels.length})
                      </Text>
                    </span>
                  }
                  style={{ marginTop: 12, marginBottom: 0 }}
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: t("mediaGeneration.imageModelRequired"),
                    },
                  ]}
                >
                  <ModelSelector
                    models={modalImageModels}
                    placeholder={t("mediaGeneration.customModelPlaceholder")}
                    customOptionLabel={(model) =>
                      t("mediaGeneration.useCustomModel", { model })
                    }
                  />
                </Form.Item>
              )}
            </Card>

            <Card size="small">
              <Space style={{ width: "100%", justifyContent: "space-between" }}>
                <Text strong>{t("mediaGeneration.enableVideo")}</Text>
                <Form.Item name="video_enabled" valuePropName="checked" noStyle>
                  <Switch size="small" />
                </Form.Item>
              </Space>
              {modalVideoEnabled && (
                <Form.Item
                  name="video_model"
                  label={
                    <span>
                      {t("mediaGeneration.videoModel")}{" "}
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        ({modalVideoModels.length})
                      </Text>
                    </span>
                  }
                  style={{ marginTop: 12, marginBottom: 0 }}
                  rules={[
                    {
                      required: true,
                      whitespace: true,
                      message: t("mediaGeneration.videoModelRequired"),
                    },
                  ]}
                >
                  <ModelSelector
                    models={modalVideoModels}
                    placeholder={t("mediaGeneration.customModelPlaceholder")}
                    customOptionLabel={(model) =>
                      t("mediaGeneration.useCustomModel", { model })
                    }
                  />
                </Form.Item>
              )}
            </Card>

            {modalSupportsThreeD && (
              <Card size="small">
                <Space
                  style={{ width: "100%", justifyContent: "space-between" }}
                >
                  <Text strong>{t("mediaGeneration.enableThreeD")}</Text>
                  <Form.Item
                    name="three_d_enabled"
                    valuePropName="checked"
                    noStyle
                  >
                    <Switch size="small" />
                  </Form.Item>
                </Space>
                {modalThreeDEnabled && (
                  <Form.Item
                    name="three_d_model"
                    label={
                      <span>
                        {t("mediaGeneration.threeDModel")}{" "}
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          ({modalThreeDModels.length})
                        </Text>
                      </span>
                    }
                    style={{ marginTop: 12, marginBottom: 0 }}
                    rules={[
                      {
                        required: true,
                        whitespace: true,
                        message: t("mediaGeneration.threeDModelRequired"),
                      },
                    ]}
                  >
                    <ModelSelector
                      models={modalThreeDModels}
                      placeholder={t("mediaGeneration.customModelPlaceholder")}
                      customOptionLabel={(model) =>
                        t("mediaGeneration.useCustomModel", { model })
                      }
                    />
                  </Form.Item>
                )}
              </Card>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              icon={<RefreshCw size={14} />}
              loading={fetchingModels}
              disabled={!modalHasKey}
              onClick={() => void handleFetchModels()}
            >
              {t("mediaGeneration.fetchModels")}
            </Button>
            <Button
              icon={<Zap size={14} />}
              loading={
                editingProvider != null &&
                testing === `${editingProvider.id}:credentials`
              }
              disabled={!modalHasKey}
              onClick={() => void handleModalTest("credentials")}
            >
              {t("mediaGeneration.testCredentials")}
            </Button>
            {modalImageEnabled && (
              <Button
                loading={
                  editingProvider != null &&
                  testing === `${editingProvider.id}:image`
                }
                disabled={!modalHasKey}
                onClick={() => void handleModalTest("image")}
              >
                {t("mediaGeneration.testImageModel")}
              </Button>
            )}
            {modalVideoEnabled && (
              <Button
                loading={
                  editingProvider != null &&
                  testing === `${editingProvider.id}:video`
                }
                disabled={!modalHasKey}
                onClick={() => void handleModalTest("video")}
              >
                {t("mediaGeneration.testVideoModel")}
              </Button>
            )}
            {modalSupportsThreeD && modalThreeDEnabled && (
              <Button
                loading={
                  editingProvider != null &&
                  testing === `${editingProvider.id}:3d`
                }
                disabled={!modalHasKey}
                onClick={() => void handleModalTest("3d")}
              >
                {t("mediaGeneration.testThreeDModel")}
              </Button>
            )}
          </div>

          {modalTestStatus && (
            <Alert
              type={
                modalTestStatus.state === "running"
                  ? "info"
                  : modalTestStatus.state === "success"
                  ? "success"
                  : "error"
              }
              showIcon
              style={{ marginTop: 12 }}
              message={
                modalTestStatus.elapsedMs !== undefined
                  ? `${modalTestStatus.message}${t(
                      "mediaGeneration.testStatusElapsed",
                      {
                        seconds: (modalTestStatus.elapsedMs / 1000).toFixed(1),
                      },
                    )}`
                  : modalTestStatus.message
              }
            />
          )}

          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 16 }}
            message={t("mediaGeneration.modelTestBillingHint")}
          />
        </Form>
      </Modal>
    </>
  );
}

export default MediaGenerationSettingsPanel;
