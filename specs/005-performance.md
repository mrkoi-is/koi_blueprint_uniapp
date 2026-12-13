# Stable 跨端性能诊断

H5 与 mp-weixin 的开发者可在本地检查启动、页面、请求和异常。无集中服务也可诊断。两端记录来源分开比较，保留原有包体限制。

- 新项目从 bootstrap 装配受限缓冲器。进入首页后刷新并离开，核对过期请求不能覆盖当前结果，重复进入不泄漏监听。
- 连续超时后核对计数、同类事件聚合和限流。上报失败时本地操作仍完成，压力降低后逐步恢复。
- 平台不支持的计时明确留空。H5 数据不能证明小程序真机的绘制。仅启用 Stable，不改变实验配置。
- 在骨架执行 npm run validate:fast、npm run build:h5、npm run build:mp-weixin、npm run check:mp-budget。另验生成产物和真实小程序操作。
