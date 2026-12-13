import type { SnapshotPort } from "../../core/local-history";

export function historyAdapter(platform: string): SnapshotPort {
  const key = "koi.performance." + platform + ".v1";
  return {
    read: () =>
      new Promise<string | undefined>((resolve, reject) => {
        uni.getStorage({
          key,
          success: (value) =>
            resolve(typeof value.data === "string" ? value.data : undefined),
          fail: (err) => {
            if (/not found|data not found/i.test(err.errMsg))
              resolve(undefined);
            else reject(new Error("local history unavailable"));
          },
        });
      }),
    save: (data: string) =>
      new Promise<void>((resolve, reject) => {
        uni.setStorage({
          key,
          data,
          success: () => resolve(),
          fail: () => reject(new Error("local history unavailable")),
        });
      }),
  };
}
/** 单独报告可观察能力。无法探测时不改变应用的环境选择。 */
export function availableHistory(platform: string, api: unknown): string[] {
  const names = ["getStorage", "setStorage"];
  if (platform === "mp-weixin") names.push("getPerformance");
  return names.filter((k) => {
    try {
      return (
        !api ||
        typeof api !== "object" ||
        typeof Reflect.get(api, k) !== "function"
      );
    } catch {
      return true;
    }
  });
}

export function runtimeGaps(platform: string) {
  return availableHistory(
    platform,
    typeof uni === "undefined" ? undefined : uni,
  );
}
