<script setup lang="ts">
import { onShow, onHide, onLoad, onUnload } from "@dcloudio/uni-app";
import { nextTick, reactive } from "vue";

import { appServices } from "../../bootstrap/container";
import { PageGeneration } from "../../features/home/public";
import HomeState from "../../features/home/components/HomeState.vue";

interface HomeViewState {
  body: string;
  errorMessage: string;
  status: "loading" | "ready" | "error";
  title: string;
}

const state = reactive<HomeViewState>({
  body: "",
  errorMessage: "",
  status: "loading",
  title: "",
});

const generation = new PageGeneration();
onShow(() => appServices.perf.observe("home.show", 0));
onHide(() => appServices.perf.observe("home.hide", 0));
onUnload(() => {
  generation.unload();
  appServices.perf.observe("home.unload", 0);
});
async function loadHome(): Promise<void> {
  const current = generation.start();
  if (!current()) return;
  const trace = appServices.perf.begin("home.load");
  state.errorMessage = "";
  state.status = "loading";

  const result = await appServices.home.load.execute(trace.id, trace.span);
  if (!current()) {
    trace.finish("cancelled");
    return;
  }
  trace.finish(result.status === "ready" ? "ok" : "failed");
  if (result.status === "ready") {
    const update = appServices.perf.begin("home.apply", trace.id, trace.span);
    appServices.perf.viewUpdate(result.welcome.title, result.welcome.body);
    state.body = result.welcome.body;
    state.status = "ready";
    state.title = result.welcome.title;

    await nextTick();
    update.finish(current() ? "ok" : "cancelled");
    return;
  }

  state.errorMessage = result.message;
  state.status = "error";
  appServices.feedback.error(result.message);
}

onLoad(() => {
  void loadHome();
});
</script>

<template>
  <view class="home">
    <text class="home__brand">KOI / UNI-APP</text>
    <HomeState
      :body="state.body"
      :error-message="state.errorMessage"
      :status="state.status"
      :title="state.title"
      @retry="loadHome"
    />
  </view>
</template>

<style scoped lang="scss">
.home {
  box-sizing: border-box;
  min-height: 100vh;
  padding: 96rpx var(--koi-space-page) calc(64rpx + env(safe-area-inset-bottom));
}

.home__brand {
  display: block;
  margin-bottom: 32rpx;
  color: var(--koi-color-primary);
  font-size: 24rpx;
  font-weight: 700;
  letter-spacing: 6rpx;
}
</style>
