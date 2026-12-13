import { PageGeneration } from "../../src/features/home/public";
import {
  availableHistory,
  historyAdapter,
} from "../../src/platform/uni/history-adapter";
import { it, expect, vi } from "vitest";
import { LocalHistory } from "../../src/core/local-history";
import { PerformanceRecorder } from "../../src/core/performance";

it("后台提交有界快照，磁盘错误后能继续，保留上次成功结果", async () => {
  const rec = new PerformanceRecorder();
  let body: string | undefined;
  let full = false;
  const port = {
    read: async () => body,
    save: async (v: string) => {
      if (full) throw new Error("full");
      body = v;
    },
  };
  const history = new LocalHistory(rec, port);
  try {
    rec.observe("home", 32, "failed");
    expect(await history.flush()).toBe(true);
    expect((await history.previous())?.total).toBe(1);
    full = true;
    rec.observe("home", 34, "failed");
    expect(await history.flush()).toBe(false);
    expect((await history.previous())?.total).toBe(1);
    expect(history.failures).toBe(1);
    full = false;
    expect(await history.flush()).toBe(true);
    const next = new LocalHistory(new PerformanceRecorder(), port);
    try {
      expect((await next.previous())?.total).toBe(2);
      body = "{}";
      await expect(next.previous()).rejects.toThrow();
    } finally {
      next.stop();
    }
  } finally {
    history.stop();
  }
});
it("连续触发只有一个写任务，销毁撤销定时器", async () => {
  vi.useFakeTimers();
  const rec = new PerformanceRecorder();
  const save = vi.fn(async () => {});
  const history = new LocalHistory(rec, { read: async () => undefined, save });
  try {
    for (let i = 0; i < 100; i++) rec.observe("list", 1);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2001);
    expect(save).toHaveBeenCalledTimes(1);
    rec.observe("bad", 5, "failed");
    history.stop();
    await vi.advanceTimersByTimeAsync(2001);
    expect(save).toHaveBeenCalledTimes(1);
  } finally {
    history.stop();
    vi.useRealTimers();
  }
});
it("离线重启后通过平台 API 重读，能力缺失可恢复", async () => {
  const storage = new Map<string, string>();
  const api = {
    setStorage: ({
      key,
      data,
      success,
    }: {
      key: string;
      data: string;
      success: () => void;
    }) => {
      storage.set(key, data);
      success();
    },
    getStorage: ({
      key,
      success,
    }: {
      key: string;
      success: (r: { data: string | undefined }) => void;
    }) => {
      success({ data: storage.get(key) });
    },
  };
  vi.stubGlobal("uni", api);
  try {
    expect(availableHistory("mp-weixin", undefined)).toHaveLength(3);
    expect(availableHistory("h5", api)).toHaveLength(0);
    expect(availableHistory("mp-weixin", api)).toEqual(["getPerformance"]);
    expect(
      availableHistory("mp-weixin", { ...api, getPerformance: () => ({}) }),
    ).toHaveLength(0);
    await historyAdapter("h5").save("first");
    await historyAdapter("mp-weixin").save("second");
    expect(await historyAdapter("h5").read()).toBe("first");
    expect(await historyAdapter("mp-weixin").read()).toBe("second");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("连续刷新切页不会被过时响应覆盖，统计大批量更新", async () => {
  const page = new PageGeneration();
  const updates = new PerformanceRecorder();
  const completions = Array.from({ length: 2000 }, (_, index) => {
    const current = page.start();
    return async () => {
      await Promise.resolve();
      if (!current()) return;
      updates.viewUpdate("新", "x".repeat(65530));
      return index;
    };
  });
  const values = await Promise.all(completions.reverse().map((fn) => fn()));
  expect(values.filter((k) => k !== undefined)).toEqual([1999]);
  expect(updates.snapshot().view).toEqual({
    updates: 1,
    utf8Bytes: 65533,
    unmeasured: 0,
  });
  const waiting = page.start();
  page.unload();
  expect(waiting()).toBe(false);
  expect(page.start()()).toBe(false);
  expect(new PageGeneration().start()()).toBe(true);
});
