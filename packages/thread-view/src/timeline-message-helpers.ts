import { isHiddenChildCompletionNotice } from "@bb/domain";
import type { EventProjectionMessage } from "./event-projection-types.js";
import { parseSentThreadMessage } from "./tool-call-parsing.js";

export function isTimelineTerminalMessage(
  message: EventProjectionMessage,
): boolean {
  return message.kind === "assistant-text" || message.kind === "error";
}

function isTimelineSummaryGroupableSteerMessage(
  message: EventProjectionMessage,
): boolean {
  return (
    message.kind === "user" &&
    message.turnRequest.kind === "steer" &&
    (message.initiator === "agent" || message.initiator === "system")
  );
}

export function isTimelineUngroupableMessage(
  message: EventProjectionMessage,
): boolean {
  if (message.kind === "user") {
    return !isTimelineSummaryGroupableSteerMessage(message);
  }
  if (message.kind === "assistant-text") {
    return message.isLegacyUserMessage === true;
  }
  if (message.kind === "command") {
    return parseSentThreadMessage(message) !== null;
  }
  return false;
}

export function isSingletonContextManagementOperation(
  messages: readonly EventProjectionMessage[],
): boolean {
  const onlyMessage = messages.length === 1 ? messages[0] : undefined;
  return (
    onlyMessage?.kind === "operation" &&
    (onlyMessage.opType === "compaction" ||
      onlyMessage.opType === "context-clear")
  );
}

export function findLastTerminalTimelineMessage(
  messages: readonly EventProjectionMessage[],
): EventProjectionMessage | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && isTimelineTerminalMessage(message)) {
      return message;
    }
  }
  return undefined;
}

/**
 * System notices the UI never shows. They are dropped from the projection so
 * they cannot split or count in a completed-turn summary. Suppressed tool-call
 * notices are always dropped. A child-completed notice is dropped unless its
 * request was rejected, because the parent never received it.
 */
export function isSuppressedSystemMessage(
  message: EventProjectionMessage,
): boolean {
  if (message.kind !== "user" || message.initiator !== "system") return false;
  const subject = message.systemMessageSubject;
  return (
    (subject?.kind === "tool-call" && subject.suppress) ||
    (message.turnRequest.status !== "rejected" &&
      isHiddenChildCompletionNotice(message.systemMessageKind, subject))
  );
}
