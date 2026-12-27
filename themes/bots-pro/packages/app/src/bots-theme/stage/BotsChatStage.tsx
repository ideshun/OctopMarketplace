import { memo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import GlobalErrorBoundary from "../../components/ErrorBoundary";
import ChatPage from "../../pages/Chat";

export interface BotsChatStageProps {
  agentId?: string;
  threadId?: string;
}

/**
 * Center column (Col 2) conversation stage.
 * Wraps ChatPage with explicit route param overrides so keeping the 4-column
 * Bots workspace mounted underneath SettingsConsoleModal never drops or resets
 * the active Bot, thread, messages, or streaming WebSocket state.
 *
 * Also isolates ChatPage inside a compact error boundary so a chat-stage crash
 * never takes down the left rail, inspector, or SettingsConsoleModal.
 */
const BotsChatStage = memo(function BotsChatStage({
  agentId,
  threadId,
}: BotsChatStageProps) {
  const navigate = useNavigate();
  const handleHome = useCallback(() => {
    navigate("/chat");
  }, [navigate]);

  return (
    <main
      data-slot="bots-chat-stage"
      className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background"
    >
      <GlobalErrorBoundary
        resetKey={`${agentId ?? ""}:${threadId ?? ""}`}
        compact
        onHome={handleHome}
      >
        <ChatPage routeParamsOverride={{ agentId, threadId }} />
      </GlobalErrorBoundary>
    </main>
  );
});

export default BotsChatStage;
