import {
  isHiddenChildCompletionNotice,
  type ThreadQueuedMessage,
} from "@bb/domain";
import type { TimelineRow } from "@bb/server-contract";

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

function isHiddenTimelineRow(row: TimelineRow): boolean {
  return (
    row.kind === "conversation" &&
    row.role === "user" &&
    row.initiator === "system" &&
    row.turnRequest.status !== "rejected" &&
    isHiddenChildCompletionNotice(
      row.systemMessageKind,
      row.systemMessageSubject,
    )
  );
}

export function visibleTimelineRows(rows: TimelineRow[]): TimelineRow[] {
  const visible = rows.flatMap((row): TimelineRow[] => {
    if (isHiddenTimelineRow(row)) return [];
    if (row.kind !== "turn" || row.children === null) return [row];
    const children = visibleTimelineRows(row.children);
    return children.length === row.children.length
      ? [row]
      : [{ ...row, children }];
  });
  return visible.length === rows.length &&
    visible.every((row, index) => row === rows[index])
    ? rows
    : visible;
}
