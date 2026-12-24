import { memo } from "react";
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
 */
const BotsChatStage = memo(function BotsChatStage({
  agentId,
  threadId,
}: BotsChatStageProps) {
  return (
    <main
      data-slot="bots-chat-stage"
      className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background"
    >
      <ChatPage routeParamsOverride={{ agentId, threadId }} />
    </main>
  );
});

export default BotsChatStage;
