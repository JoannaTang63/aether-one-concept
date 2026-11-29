# AETHER ONE

Joanna Tang 品牌的未来无线耳机概念作品。设计师：Joanna Tang，一位大学生。网站不接受订单、不收集支付数据，所有产品参数均为虚构概念参数。

## 本机启动

本项目复用 Qoder 自带的 Node 24；npm 启动器仅保存在本项目 `.tooling/`，依赖仅在 `node_modules/`，没有安装全局 Node/npm，也没有修改系统 PATH。

```sh
sh run.sh dev
sh run.sh build
sh run.sh preview
```

`run.sh` 使用当前 macOS 上 Qoder 的安装位置；若 Qoder 移动或卸载，需使用系统已安装的 Node 24+。

在已有标准 Node/npm 的电脑上：

```sh
npm ci
npm run dev
npm run build
npm run preview
```

## 源码结构

- `src/App.tsx`：页面、导航、热点、配色、拖拽、全屏和概念声明。
- `src/globals.css`：响应式样式及 Sites Nudge 设计令牌。
- `src/three/product.ts`：程序化几何、PBR 材质、独立零件与拆解接口。
- `src/three/experience.ts`：单 Canvas 渲染器、相机、程序化环境、光线与声波。
- `src/animation/story.ts`：同一归一化进度下的绝对镜头关键帧。
- `scripts/check-story.mjs`：时间线可逆性与拆解归位检查。
- `public/fonts/`：自托管 Inter Tight 与 IBM Plex Mono。

## 时间线

桌面 720svh、手机 590svh。进度 0–13% 为 Hero，13–29% 为登场，29–46% 为工业设计，46–65% 为拆解重组，65–82% 为沉浸声场，82–100% 为配色与 360° 查看。GSAP ScrollTrigger 是唯一滚动主轴；相机与模型属性按绝对关键帧插值，不累加变换。

爆炸图按钮只覆盖当前声学场景，离开场景后归还给滚动时间线。配色跨场景保留。拖拽只在设计、配置和全屏查看中启用；触屏保留原生纵向滚动，也提供可键盘操作的旋转按钮。

## 性能与可访问性

桌面 DPR 上限 1.75，移动端 1.5；移动端关闭后处理，降低粒子数量。持续低帧率时逐级降低渲染质量。隐藏页面暂停渲染。系统减少动态时关闭悬浮、旋转、扫光、声波运动与长距离旋转。WebGL 不可用时提供说明而非空白。

静态零件按材质合并，声波使用 InstancedMesh，半透明饰板采用透明混合而非额外透射通道；阴影仅投射主要形体，几何细分按视觉需要收敛。浏览器 QA 数据用于确认绘制与三角形预算，不代替实体设备 GPU、触摸和耗电测试。

所有交互均为 DOM 按钮。菜单及概念声明使用现有无障碍 Dialog；热点支持 Esc 关闭。浏览器不支持 Fullscreen API 时使用同页全视口展示。

## 范围与限制

这是设计概念展示，不代表真实产品、已实现的声学指标或制造可行性。手机布局测试不等于实体手机 GPU、触摸及耗电测试；浏览器局部帧率不是跨设备性能保证。没有自动播放音频，没有支付、表单或后台服务。

静态输出目录为 `dist/`；不要发布 `.tooling/`、`node_modules/`、源码或开发工具。

基础 UI 资源来源保留于 `PROVENANCE.md` 和 `vendor/`。
