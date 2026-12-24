import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { message } from "@/utils/message";
import { request } from "../../api/request";
import {
  selectEnabledExperts,
  useAgent,
  type OctopAgent,
} from "../../context/AgentContext";
import CreateFromExpertDrawer, {
  type CreateFromTemplateSource,
} from "../../pages/Experts/components/CreateFromExpertDrawer";
import type { ExpertSummary } from "../../pages/Experts/components/ExpertCard";
import TeamDrawer from "../../pages/Experts/components/TeamDrawer";
import ManagedDrawer from "../../pages/Experts/components/ManagedDrawer";
import ChatEditExpertDrawer from "../../pages/Chat/components/ChatEditExpertDrawer";
import { apiErrorMessage } from "../../utils/apiError";
import { isOwnedExpert } from "../../utils/sharedExpert";
import { isTeamAgent } from "../../utils/teamAgent";
import type { BotCreateDrawerKind } from "../shell/BotsWorkspaceContext";

interface BotCreateDrawerHostProps {
  createKind: BotCreateDrawerKind | null;
  onCloseCreate: () => void;
  editingAgent: OctopAgent | null;
  onCloseEdit: () => void;
  onOpenTemplateMarket: () => void;
}

export default function BotCreateDrawerHost({
  createKind,
  onCloseCreate,
  editingAgent,
  onCloseEdit,
  onOpenTemplateMarket,
}: BotCreateDrawerHostProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { agents, refresh, setActiveAgent } = useAgent();
  const lang: "zh" | "en" = i18n.language?.startsWith("zh") ? "zh" : "en";

  const [blankSource, setBlankSource] =
    useState<CreateFromTemplateSource | null>(null);

  useEffect(() => {
    if (createKind === "template") {
      onCloseCreate();
      onOpenTemplateMarket();
      return;
    }
    if (createKind !== "blank") {
      setBlankSource(null);
      return;
    }
    let cancelled = false;
    void request<ExpertSummary>("/experts/default")
      .then((expert) => {
        if (!cancelled) setBlankSource({ kind: "builtin", expert });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        message.error(apiErrorMessage(err, t("experts.createFailed"), t));
        onCloseCreate();
      });
    return () => {
      cancelled = true;
    };
  }, [createKind, onCloseCreate, onOpenTemplateMarket, t]);

  const teamEligibleMembers = useMemo(
    () =>
      agents.filter(
        (item) =>
          item.kind !== "team" &&
          !item.bridge &&
          (isOwnedExpert(item) || item.is_shared),
      ),
    [agents],
  );

  const superTeamInitialIds = useMemo(
    () =>
      selectEnabledExperts(agents, null, { pinActive: false })
        .filter(
          (item) =>
            !isTeamAgent(item) &&
            !item.bridge &&
            (isOwnedExpert(item) || item.is_shared),
        )
        .map((item) => item.agent_id),
    [agents],
  );

  const handleCreatedAndSwitch = async (agentId: string) => {
    onCloseCreate();
    await refresh({ silent: true, force: true });
    if (agentId) {
      setActiveAgent(agentId);
      navigate(`/chat/${encodeURIComponent(agentId)}`);
    }
  };

  return (
    <>
      <CreateFromExpertDrawer
        open={createKind === "blank" && blankSource != null}
        source={blankSource}
        lang={lang}
        onClose={onCloseCreate}
        onCreated={(agentId) => {
          void handleCreatedAndSwitch(agentId);
        }}
      />

      {createKind === "team" || createKind === "super-team" ? (
        <TeamDrawer
          open
          mode="create"
          experts={teamEligibleMembers}
          initialMemberIds={
            createKind === "super-team" ? superTeamInitialIds : undefined
          }
          onClose={onCloseCreate}
          onSaved={(team) => {
            void handleCreatedAndSwitch(team.agent_id);
          }}
        />
      ) : null}

      {createKind === "managed" ? (
        <ManagedDrawer
          open
          onClose={onCloseCreate}
          onCreated={(agentId) => {
            void handleCreatedAndSwitch(agentId);
          }}
        />
      ) : null}

      <ChatEditExpertDrawer agent={editingAgent} onClose={onCloseEdit} />
    </>
  );
}
