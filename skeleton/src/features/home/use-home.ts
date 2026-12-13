import type { WelcomeMessage, WelcomeRepository } from "./model";

export type LoadHomeResult =
  | {
      readonly status: "ready";
      readonly welcome: WelcomeMessage;
    }
  | {
      readonly status: "error";
      readonly message: string;
    };

export class LoadHome {
  constructor(private readonly repository: WelcomeRepository) {}

  async execute(
    operationId?: string,
    parentSpan?: string,
  ): Promise<LoadHomeResult> {
    try {
      const welcome = await this.repository.load(operationId, parentSpan);
      return {
        status: "ready",
        welcome,
      };
    } catch (cause: unknown) {
      return {
        status: "error",
        message:
          cause instanceof Error
            ? cause.message
            : "Unable to load the application.",
      };
    }
  }
}
/** 每个页面独立持有。退出后旧请求只能结束计时，不能修改界面。 */
export class PageGeneration {
  private ticket = 0;
  private unloaded = false;
  start() {
    const ticket = ++this.ticket;
    return () => !this.unloaded && ticket === this.ticket;
  }
  unload() {
    this.unloaded = true;
    this.ticket++;
  }
}
