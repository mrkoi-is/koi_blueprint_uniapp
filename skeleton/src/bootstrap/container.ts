import { LocalHistory } from "../core/local-history";
import { historyAdapter, runtimeGaps } from "../platform/uni/history-adapter";
import { PerformanceRecorder } from "../core/performance";
import type { HttpClient } from "../core/http/http-client";
import { resolveRuntimeConfig } from "../core/config/runtime-config";
import type { FeedbackPort } from "../core/feedback/feedback-port";
import {
  DemoWelcomeRepository,
  LoadHome,
  RemoteWelcomeRepository,
  type WelcomeRepository,
} from "../features/home/public";
import { UniFeedbackAdapter } from "../platform/uni/feedback-adapter";
import { UniHttpClient } from "../platform/uni/uni-http-client";
import { UniRuntimeAdapter } from "../platform/uni/runtime-adapter";

interface AppServices {
  readonly perf: PerformanceRecorder;
  readonly history: LocalHistory;
  readonly feedback: FeedbackPort;
  readonly home: {
    readonly load: LoadHome;
  };
}

function createServices(): AppServices {
  const runtime = new UniRuntimeAdapter();
  const config = resolveRuntimeConfig(runtime.facts(), {
    apiBaseUrlLocal: import.meta.env.VITE_API_BASE_URL_LOCAL,
    apiBaseUrlProduction: import.meta.env.VITE_API_BASE_URL_PRODUCTION,
    apiBaseUrlStaging: import.meta.env.VITE_API_BASE_URL_STAGING,
    requestTimeoutMs: import.meta.env.VITE_REQUEST_TIMEOUT_MS,
  });
  const perf = new PerformanceRecorder();
  perf.observe("platform." + config.platform.replace("-", "."), 0);
  for (const missing of runtimeGaps(config.platform))
    perf.observe("unsupported." + missing, 0);
  const transport = new UniHttpClient(
    config.apiBaseUrl,
    config.requestTimeoutMs,
  );
  const http: HttpClient = {
    async request(input) {
      const span = perf.begin(
        "http.request",
        input.headers?.["X-Koi-Trace"],
        input.headers?.["X-Koi-Parent"],
      );
      try {
        const value = await transport.request({
          ...input,
          headers: {
            ...input.headers,
            "X-Koi-Trace": span.id,
            "X-Koi-Parent": span.span,
            "X-Koi-Attempt": "1",
          },
        });
        span.finish();
        return value;
      } catch (error) {
        span.finish("failed");
        throw error;
      }
    },
  };
  const welcomeRepository: WelcomeRepository = config.useLocalDemoData
    ? new DemoWelcomeRepository(config.appTitle)
    : new RemoteWelcomeRepository(http);

  return {
    perf,
    history: new LocalHistory(perf, historyAdapter(config.platform)),
    feedback: new UniFeedbackAdapter(),
    home: {
      load: new LoadHome(welcomeRepository),
    },
  };
}

export const appServices = createServices();
