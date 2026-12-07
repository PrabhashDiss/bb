import { makeThreadQueuedMessage } from "@bb/test-helpers/domain-fixtures";
import { describe, expect, it } from "vitest";
import {
  isTransientSystemNotice,
  visibleQueuedMessages,
} from "@/lib/queued-system-notice";

const notice = { kind: "child-completed" as const, subject: null };

describe("visibleQueuedMessages", () => {
  it("hides bb notices that are still collecting or being delivered", () => {
    const collecting = makeThreadQueuedMessage({
      id: "collecting",
      systemNotice: notice,
      waitingOn: { kind: "time" },
    });
    const delivering = makeThreadQueuedMessage({
      id: "delivering",
      systemNotice: notice,
      waitingOn: null,
    });
    const user = makeThreadQueuedMessage({
      id: "user",
      waitingOn: { kind: "time" },
    });
    expect(
      visibleQueuedMessages([collecting, user, delivering]).map(
        (row) => row.id,
      ),
    ).toEqual(["user"]);
  });

  it("hides child-completed notices even while waiting on a busy thread, but keeps failures", () => {
    const completed = makeThreadQueuedMessage({
      id: "completed",
      systemNotice: notice,
      waitingOn: { kind: "thread-busy" },
    });
    const failed = makeThreadQueuedMessage({
      id: "failed",
      systemNotice: { kind: "child-failed", subject: null },
      waitingOn: { kind: "thread-busy" },
    });
    expect(
      visibleQueuedMessages([completed, failed]).map((row) => row.id),
    ).toEqual(["failed"]);
  });

  it("hides a queued batch of only completions and keeps one with an interruption", () => {
    const batch = (id: string, statuses: ("completed" | "interrupted")[]) =>
      makeThreadQueuedMessage({
        id,
        systemNotice: {
          kind: "child-outcome-batch",
          subject: {
            kind: "thread-batch",
            count: statuses.length,
            outcomes: statuses.map((status, index) => ({
              threadId: `child-${index}`,
              status,
            })),
          },
        },
        waitingOn: { kind: "thread-busy" },
      });
    expect(
      visibleQueuedMessages([
        batch("all", ["completed", "completed"]),
        batch("mixed", ["completed", "interrupted"]),
      ]).map((row) => row.id),
    ).toEqual(["mixed"]);
  });

  it("keeps a failed child-completed notice visible", () => {
    const failedDelivery = makeThreadQueuedMessage({
      id: "failed-delivery",
      systemNotice: notice,
      waitingOn: { kind: "thread-busy" },
      failureReason: "Provider rejected the turn",
    });
    expect(visibleQueuedMessages([failedDelivery])).toEqual([failedDelivery]);
  });

  it("keeps bb notices that are stuck or failed", () => {
    expect(
      isTransientSystemNotice(
        makeThreadQueuedMessage({
          systemNotice: notice,
          waitingOn: { kind: "host-offline", hostName: "M4" },
        }),
      ),
    ).toBe(false);
    expect(
      isTransientSystemNotice(
        makeThreadQueuedMessage({
          systemNotice: notice,
          waitingOn: { kind: "time" },
          failureReason: "Provider rejected the turn",
        }),
      ),
    ).toBe(false);
  });

  it("returns the same list when nothing is hidden", () => {
    const rows = [makeThreadQueuedMessage({ waitingOn: null })];
    expect(visibleQueuedMessages(rows)).toBe(rows);
  });
});
