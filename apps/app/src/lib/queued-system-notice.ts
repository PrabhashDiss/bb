import {
  isHiddenChildCompletionNotice,
  type ThreadQueuedMessage,
} from "@bb/domain";

export function isTransientSystemNotice(
  queuedMessage: Pick<
    ThreadQueuedMessage,
    "failureReason" | "systemNotice" | "waitingOn"
  >,
): boolean {
  if (queuedMessage.systemNotice === null) return false;
  if (queuedMessage.failureReason !== null) return false;
  return (
    queuedMessage.waitingOn === null || queuedMessage.waitingOn.kind === "time"
  );
}

function isHiddenCompletionNotice(queuedMessage: ThreadQueuedMessage): boolean {
  const notice = queuedMessage.systemNotice;
  return (
    notice !== null &&
    queuedMessage.failureReason === null &&
    isHiddenChildCompletionNotice(notice.kind, notice.subject)
  );
}

function isHiddenNotice(queuedMessage: ThreadQueuedMessage): boolean {
  return (
    isTransientSystemNotice(queuedMessage) ||
    isHiddenCompletionNotice(queuedMessage)
  );
}

export function visibleQueuedMessages(
  queuedMessages: readonly ThreadQueuedMessage[],
): readonly ThreadQueuedMessage[] {
  return queuedMessages.some(isHiddenNotice)
    ? queuedMessages.filter((queuedMessage) => !isHiddenNotice(queuedMessage))
    : queuedMessages;
}
