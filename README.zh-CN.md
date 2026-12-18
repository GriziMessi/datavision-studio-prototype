# 视觉数据生产工作台

[English](README.md) · 简体中文

这套交互原型展示了一个视觉数据批次从素材导入、标注复核到数据集导出的过程。访客还可以选择示例数据，查看训练前的检查结果并运行模拟作业。

**Sylvan, Qishu Wen** · 产品经理、产品设计负责人<br>
**仅限非商业使用**

**v1.2.0 现已发布。** 点击双层卡片图标切换语言，使用工作台顶栏的滑块切换浅色与深色主题。

<!-- access:start -->
[在线演示](https://grizimessi.github.io/datavision-studio-prototype/) · [离线 HTML](https://github.com/GriziMessi/datavision-studio-prototype/releases/latest/download/datavision-studio.html) · [完整源码](src/) · [使用说明](docs/user-guide/guide.pdf)
<!-- access:end -->

![批次中心中的检测和分割批次、筛选条件与标注进度](docs/screenshots/zh-CN/batches.jpg)

## 用一个批次体验复核与入库

登录页和工作台右上角都可以通过双层卡片图标切换语言。演示账号和密码均为 **`v1_demo02`**。请使用测试素材。

1. 在「批次」搜索 `abc02016`，点击结果行打开[批次详情](docs/screenshots/zh-CN/drawer.jpg)。初始数据中有 240 张素材，其中 92 张已标注并通过复核。
2. 点击「进入复核」，搜索 `1183`。列表只显示 [1183.png](docs/screenshots/zh-CN/filter.jpg)。点击「整批入库」，[确认框](docs/screenshots/zh-CN/archive.jpg)仍会列出全部 92 张已通过的图片。其余 148 张未标注素材不在本次入库范围内。
3. 确认入库后，可以直接下载数据集 ZIP，也可以进入「训练」选择该批次。保留全部标签时，[预检结果](docs/screenshots/zh-CN/labels.jpg)为训练集 74 张、验证集 9 张、测试集 9 张。

想体验退回重标，可以新建批次，设置视角并导入一张测试图片，在「标注」领取、绘制并提交审阅。复核人员退回后，图片会重新出现在标注队列中。

浏览器允许本地存储时，刷新会保留操作记录。要重做示例，点击头像并选择「重置演示数据」，确认后会清除当前演示进度。

## 数据生产流程与岗位协作

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/diagrams/workflow-zh-CN-dark.svg">
  <img src="docs/diagrams/workflow-zh-CN-light.svg" width="100%" alt="素材经标注、复核后整批入库，可导出数据集或用于训练。退回的图片重新标注。">
</picture>

采集人员将素材导入批次，标注人员领取图片并提交成果。复核人员可退回需要修改的图片。复核范围内的图片全部通过且视角齐全后，即可整批入库。算法工程师可直接用已入库批次创建训练快照。

项目管理人员通过批次进度和标注统计跟踪交付，系统管理员通过健康页查看采集和预标任务。演示账号可以体验六个岗位的操作。

## 八个工作区

| 工作区 | 可以完成的操作 |
| --- | --- |
| [数据导入](docs/screenshots/zh-CN/import.jpg) | 新建或选择批次，设置视角和标签，从本机图片、视频抽帧、[数据集回导](docs/screenshots/zh-CN/dataset.jpg)等七种来源导入素材。 |
| [批次中心](docs/screenshots/zh-CN/batches.jpg) | 按类型和状态筛选批次，查看标注进度，从详情进入导入或复核。 |
| [标注工作区](docs/screenshots/zh-CN/annotate.jpg) | 每次最多领取 15 张图片，绘制检测框或多边形，保存草稿、提交审阅或修改退回的标注。 |
| [复核与导出](docs/screenshots/zh-CN/review.jpg) | 放大图片核对标注，逐张或批量通过、退回，整批入库后导出数据集 ZIP。 |
| [标注成果统计](docs/screenshots/zh-CN/stats.jpg) | 跟踪标注率和待审核数量，按设备、标注类型或标签筛选明细并导出 CSV。 |
| [批次回收站](docs/screenshots/zh-CN/trash.jpg) | 按名称或短 ID 查找批次，在保留期内单个或批量恢复。 |
| [系统健康](docs/screenshots/zh-CN/health.jpg) | 查看采集任务、预标积压和最近异常事件。 |
| [模型训练](docs/screenshots/zh-CN/queue.jpg) | 选择已入库批次和标签，检查数据切分，创建快照或提交模拟训练作业。 |

## 本地运行

准备 Node.js 24 与 pnpm 11.25.0，在仓库根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

使用桌面版 Chrome 或 Edge 打开 Vite 输出的本地地址。

### 离线版本

```sh
pnpm build
pnpm test
```

双击 `dist/datavision-studio.html`。部署入口 `dist/pages/index.html` 与它内容一致。本机图片使用压缩预览。摄像头、对象存储、远程地址和训练任务均使用模拟逻辑，无需后端或环境密钥。ZIP 和 CSV 会下载到本机。

## 文档与许可

[中英双语 HTML 手册](docs/user-guide/guide.html)（下载后打开） · [验证方法](docs/verification.md) · [版本记录](CHANGELOG.md)

作者独立维护。允许学习、修改和非商业再发布，须保留原作者署名与项目来源。详见[使用许可](LICENSE)、[署名声明](NOTICE.md)和[第三方许可](THIRD_PARTY_LICENSES.txt)。
