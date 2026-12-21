# AI Mold Copilot

[在线演示](https://hangzay.github.io/ai-mold-copilot/) · [跑车外壳评审](https://hangzay.github.io/ai-mold-copilot/#review/gt) · [盾牌 STEP 预览](https://hangzay.github.io/ai-mold-copilot/#model/example)

面向玩具注塑工程师的开模前评审演示。免登录，支持电脑和手机。

## 体验

1. 选择 GT 跑车外壳、盾牌、肩甲、跑车前盖或卡车窗框。青色圆点标进胶点，橙色标识潜在熔接痕。
2. 在同一视角对比两种方案。改变关注的外观面，查看助手如何调整建议，也可展开看单一方案。
3. 点击“调整模型”，修改尺寸、局部特征和名义壁厚。拖动 A、B 点标注进胶位置，选择材料，并按需补充模温、熔体温度和注射时间。三维视图为简化模型，可导出 STL 测试几何导入，不用于开模加工。对比图的标注采用二维相对坐标。
4. 调整参数后隐藏基准风险，等待重新求解。评审单记录当前参数，可填写备注并打印或另存为 PDF。复制的链接含样例、外观选择和调整参数，不含备注与对话。
5. 自选 STEP、STP 或 STL 文件进行浏览器本地解析。可旋转缩放、查看网格和包围盒、填写材料及工艺资料、导出清单。STL 假定为毫米。自带盾牌是独立、简化的几何示例。

[48 秒实机演示](https://hangzay.github.io/ai-mold-copilot/#video) 最后一节使用 [Prusa Research MK3S 风扇导流罩](https://github.com/prusa3d/Original-Prusa-i3/blob/MK3S/Printed-Parts/STEP/fan-shroud.stp) 测试外部文件解析。该零件原为 3D 打印设计。

图片与风险位置均为原创概念示意。五个样例使用预设资料和规则判断，不运行真实注塑求解，不代表品牌实物工艺。自选文件仅用于预览，浏览器不会把 CAD 模型上传到服务器。请用现场工艺、真实求解结果与试模记录核实工程决定。

## 本地开发

使用 Node.js 22.12 或更新版本，运行 `npm ci` 和 `npm run dev`。执行 `npm run build` 生成静态站点 dist。构建时从 npm 包复制几何内核及许可文件。发布时将 dist 内容同步到 gh-pages 分支根目录，保留 .nojekyll。GitHub Pages 仅用于静态样例展示。

## 浏览器测试

运行 `npx playwright install chromium --only-shell` 安装浏览器。构建后在一个终端运行 `npx vite preview --port 4173`，在另一个终端运行 `npm test`。可用环境变量 SITE_URL 检查部署后的站点，QA_DIR 指定截图和 PDF 存放位置。测试覆盖五个样例、热点、外观切换、问答、单页报告、STEP/STL、损坏文件和多种屏宽。

用 `VIDEO=1 node tests/adjust.mjs` 检查五组参数的编辑、分享与还原、STL 导出和视频跳转。可额外设置 `CAD_TEST` 为本机测试文件路径。

## Qwen4 Max 讲解和本机实时问答

公开站展示 [Qwen4 Max](https://help.aliyun.com/zh/model-studio/qwen4-max) 生成并经校订的样例讲解，常用问答和指令由浏览器本地匹配。公开站不提供实时接口，不需要密钥。

本机实时版须先构建静态站点，并在终端通过 `MOLD_KEY_FILE` 指向保存在仓库外的百炼 CSV（两列键值对，包含 apiKey 和 openAiCompatible）。也可在服务端环境设置 `MOLD_API_KEY` 和 `MOLD_COMPLETIONS_URL`。勿在仓库、前端变量或网页中保存凭据。

运行 `node server/local.mjs` 并打开 [本机评审工作台](http://127.0.0.1:8787/#review/gt)。如果需要读取系统代理环境变量，可在支持该参数的 Node.js 版本中加 `--use-env-proxy`。服务仅监听本机回环地址，限定同源请求。使用完按 Ctrl+C 停止。请勿转发端口或部署到公网。

仅主动向实时助手提问时调用百炼，会使用账户额度。样例问答提供当前样例与调整条件、问题和最近两轮对话。导入模型时，仅在提问时提供包围盒与面数、用户填写的材料和工艺信息、问题，文件名与文件内容均留在浏览器。建议先脱敏。模型仅辅助梳理复核事项，不能代替真实仿真。

## 流程参考与依赖

- [Moldflow 进胶位置](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Tutorials/files/New-User-Quick-Start/Fill-Analysis-Quick-Start/LM_SET_INJ_LOCATION_TUTORIAL.html) 和 [熔接线结果](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Results/files/Fill-or-flow-results/GUID-BEEA8CE2-D25E-4A87-851E-E2068AB9D94B.html)
- [Moldex3D 充填分析](https://www.moldex3d.com/products/software/moldex3d/flow/) 和 [熔接线评估](https://www.moldex3d.com/blog/top-story/upgraded-weld-line-analysis-for-enhanced-part-appearance-and-strength/)
- [Three.js](https://github.com/mrdoob/three.js)、[Lucide](https://github.com/lucide-icons/lucide)、[occt-import-js](https://github.com/kovacsv/occt-import-js) 和 [Open CASCADE](https://github.com/Open-Cascade-SAS/OCCT)。部署包含原有 JS/WASM 文件及 licenses、kernel 目录中的许可文本。版本由 package-lock.json 固定。
