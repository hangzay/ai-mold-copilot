# AI Mold Copilot

[在线演示](https://hangzay.github.io/ai-mold-copilot/) · [跑车外壳评审](https://hangzay.github.io/ai-mold-copilot/#review/gt) · [盾牌 STEP 预览](https://hangzay.github.io/ai-mold-copilot/#model/example)

面向玩具注塑工程师的开模前评审演示。免登录，支持电脑和手机。

## [改模工作台](https://hangzay.github.io/ai-mold-copilot/#revision)

1. 叠加查看 A 版与最新图样。定位槽中心横坐标从 32 调到 44 mm，镶件数量仍为 1。可以拖动槽或输入位置、槽宽、槽长、圆角、孔径和板厚。按需导出 SVG 和 STL。输入步长不代表加工公差。
2. 在 Agent 输入“槽宽改为 16，孔径改为 6.5”或“螺钉改为 6 件，水嘴改为 2 件”。先审阅建议，再确认、取消或撤销。公共版用浏览器内规则识别指令。本机可单独点击 Qwen4 Max 复核，只发送示例尺寸变化、数量变化和复核状态。
3. BOM 核对列出新增、删除、沿用及规格、版次、数量变化。可单独导入两份 UTF-8 CSV，每份最多 2 MB、2,000 行，表头为料号、名称、规格、版次、数量。每个料号只能出现一次。两份文件留在浏览器中。
4. 复核记录属于示例改模单，需人工填写。继续改动将撤销复核。离开页面前请下载记录。演示不签发生产图纸、不自动下单。

## 体验

1. 选择 GT 跑车外壳、盾牌、肩甲、跑车前盖或卡车窗框。青色圆点标进胶点，橙色标识潜在熔接痕。
2. 在同一视角对比两种方案。改变关注的外观面，查看助手如何调整建议，也可展开看单一方案。
3. 点击“调整模型”，修改尺寸、局部特征和名义壁厚。拖动 A、B 点标注进胶位置，选择材料，并按需补充模温、熔体温度和注射时间。三维视图为简化模型，可导出 STL 测试几何导入，不用于开模加工。对比图的标注采用二维相对坐标。
4. 调整参数后隐藏基准风险，等待重新求解。评审单记录当前参数，可填写备注并打印或另存为 PDF。复制的链接含样例、外观选择和调整参数，不含备注与对话。
5. [导入自己的 STEP、STP、IGES、IGS 或 STL](https://hangzay.github.io/ai-mold-copilot/#model) 或 [试用盾牌 STEP](https://hangzay.github.io/ai-mold-copilot/#model/example)，在三维表面标出进胶位置和外观检查位，也能制作评审单。

## 自选零件评审

导入 STEP 或 IGES 前可选择细分档位。拔模初筛按网格三角面法向与指定开模方向计算，低角度占比以总三角面面积为分母。它受网格质量、面方向和细分档位影响，不能判断实际干涉。材料库仅按主动操作保存在当前浏览器，可删除。等向收缩补偿以原文件为基准，每次确认都覆盖当前缩放。

1. 在浏览器打开不超过 30 MB 的模型。STEP 转换为毫米，STL 默认单位为毫米。核对模型包围盒，可等比缩放，也可取消勾选单独调整 X、Y、Z。STL 导出保持坐标方向，围绕原包围盒中心缩放。壁厚仅作工艺记录，不重新构建局部 CAD 特征。
2. 初始 A、B、1、2 为操作示例。拖动标记或先选择按钮再点击模型表面，可以调整两处候选进胶点与两处重点检查位。标记跟随原始三角面，允许看到背面投影。可以给检查位命名，在对比视图同步转动两个方案。
3. 根据已有分析或实物记录，分别为 A、B 手动标注一处接痕。表格显示直线距离，不能据此预测接痕。修改工艺或尺寸会清除相关标记。点击查看评审单，填写备注并打印或另存为 PDF。
4. 复制链接可分享检查位名称、相对缩放、工艺资料和点位。链接包含可解码的设置，请只发送给获准人员。链接不含模型、文件名、聊天内容或工程师备注。接收人在浏览器中选择同一份原始文件，系统核对文件后恢复设置。单独导出的 STL 不能替代原文件恢复链接。

[48 秒实机演示](https://hangzay.github.io/ai-mold-copilot/#video) 最后一节使用 [Prusa Research MK3S 风扇导流罩](https://github.com/prusa3d/Original-Prusa-i3/blob/MK3S/Printed-Parts/STEP/fan-shroud.stp) 测试外部文件解析。该零件原为 3D 打印设计。

五个样例使用预设资料和规则判断。自选模型使用实际几何与人工标注。应用不执行物理求解，浏览器不会把 CAD 模型上传到服务器。请用现场工艺、真实求解结果与试模记录核实工程决定。

## 本地开发

执行 `npm run build` 后自动打包可断网打开的 `offline/AI-Mold-Copilot.html`。要改存放目录，请将相对项目根目录的路径写入本地 `.offline-target` 文件。构建会更新该目录下同名文件。预览端口为 4173 时运行 `npm run test:revision`，也可用环境变量 `HTML` 指向导出的文件做断网测试。

使用 Node.js 22.12 或更新版本，运行 `npm ci` 和 `npm run dev`。执行 `npm run build` 生成静态站点 dist。构建时从 npm 包复制几何内核及许可文件。发布时将 dist 内容同步到 gh-pages 分支根目录，保留 .nojekyll。GitHub Pages 仅用于静态样例展示。

## 浏览器测试

运行 `npx playwright install chromium --only-shell` 安装浏览器。构建后在一个终端运行 `npx vite preview --port 4173`，在另一个终端运行 `npm test`。可用环境变量 SITE_URL 检查部署后的站点，QA_DIR 指定截图和 PDF 存放位置。测试覆盖五个样例、热点、外观切换、问答、单页报告、STEP/STL、损坏文件和多种屏宽。

用 `VIDEO=1 node tests/adjust.mjs` 检查五组参数的编辑、分享与还原、STL 导出和视频跳转。运行 `node tests/import.mjs` 验证自选零件评审，覆盖三维选点、尺寸回读、分享链接、文件匹配、问答、打印和移动端。可额外设置 `CAD_TEST` 为本机测试文件路径。

## Qwen4 Max 讲解和本机实时问答

公开站展示 [Qwen4 Max](https://help.aliyun.com/zh/model-studio/qwen4-max) 生成并经校订的样例讲解，常用问答和指令由浏览器本地匹配。公开站不提供实时接口，不需要密钥。

本机实时版须先构建静态站点，并在终端通过 `MOLD_KEY_FILE` 指向保存在仓库外的百炼 CSV（两列键值对，包含 apiKey 和 openAiCompatible）。也可在服务端环境设置 `MOLD_API_KEY` 和 `MOLD_COMPLETIONS_URL`。勿在仓库、前端变量或网页中保存凭据。

运行 `node server/local.mjs` 并打开 [本机评审工作台](http://127.0.0.1:8787/#review/gt)。如果需要读取系统代理环境变量，可在支持该参数的 Node.js 版本中加 `--use-env-proxy`。服务仅监听本机回环地址，限定同源请求。使用完按 Ctrl+C 停止。请勿转发端口或部署到公网。

仅主动向实时助手提问时调用百炼，会使用账户额度。样例问答提供当前样例与调整条件、问题和最近两轮对话。自选模型在提问时提供包围盒与面数、材料及工艺资料、标注摘要、问题和最近两轮问答。文件名与文件内容均留在浏览器。建议先脱敏。模型仅辅助梳理复核事项，不能代替真实仿真。

## 流程参考与依赖

- [Moldflow 进胶位置](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Tutorials/files/New-User-Quick-Start/Fill-Analysis-Quick-Start/LM_SET_INJ_LOCATION_TUTORIAL.html) 和 [熔接线结果](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Results/files/Fill-or-flow-results/GUID-BEEA8CE2-D25E-4A87-851E-E2068AB9D94B.html)
- [Moldex3D 充填分析](https://www.moldex3d.com/products/software/moldex3d/flow/) 和 [熔接线评估](https://www.moldex3d.com/blog/top-story/upgraded-weld-line-analysis-for-enhanced-part-appearance-and-strength/)
- [Three.js](https://github.com/mrdoob/three.js)、[Lucide](https://github.com/lucide-icons/lucide)、[occt-import-js](https://github.com/kovacsv/occt-import-js) 和 [Open CASCADE](https://github.com/Open-Cascade-SAS/OCCT)。部署包含原有 JS/WASM 文件及 licenses、kernel 目录中的许可文本。版本由 package-lock.json 固定。
