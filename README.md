# AI Mold Copilot

[在线演示](https://hangzay.github.io/ai-mold-copilot/) · [跑车外壳评审](https://hangzay.github.io/ai-mold-copilot/#review/gt) · [盾牌 STEP 预览](https://hangzay.github.io/ai-mold-copilot/#model/example)

面向玩具注塑工程师的开模前评审演示。免登录，支持电脑和手机。

## [在三维模型上试拆件](https://hangzay.github.io/ai-mold-copilot/#model/example)

1. 导入后，零件树列出可识别的实体。STEP 和 IGES 默认用精细网格，可以选展示级。STL 保留原网格。细分程度影响显示和网格分割，不能用来判断加工精度。
2. 选择一个封闭实体。点「自动拆分」并选 2 至 4 件。查看推荐切面后确认。自动拆分沿同一局部轴切分，适合分段展示。切面可能穿过孔槽，分段也可能包含不相连的区域。
3. 选择「手动分割」可独立设置 X、Y、Z 方向与切面位置。输入百分比或距局部包围盒起点的毫米数。可继续分割子件。
4. 原始文件留在当前页面，点击「原始模型」可对照或下载。零件树和三维图中的 P02.1 表示 P02 的第一个子件。分件可单独修改和导出。Ctrl+Z 撤销，Ctrl+Y 或 Ctrl+Shift+Z 重做。撤销后产生的新修改会替代后续步骤，重新导入和刷新页面会清空该模型的历史。
5. 公开站和离线版通过本地几何分析推荐切面。STEP 盾牌样件包含预先取得的 Qwen4 Max 方案。使用本机服务时点击「Qwen4 Max 推荐切面」才发送几何摘要。模型从候选方案中选择编号，浏览器校验并实际分割，接口不可用时标明使用本地计算。

## [改模工作台](https://hangzay.github.io/ai-mold-copilot/#revision)

1. 叠加查看 A 版与最新图样。定位槽中心横坐标从 32 调到 44 mm，镶件数量仍为 1。可以拖动槽或输入位置、槽宽、槽长、圆角、孔径和板厚。按需导出 SVG 和 STL。输入步长不代表加工公差。
2. 在 Agent 输入“槽宽改为 16，孔径改为 6.5”或“螺钉改为 6 件，水嘴改为 2 件”。先审阅建议，再确认、取消或撤销。公共版用浏览器内规则识别指令。本机可单独点击 Qwen4 Max 复核，只发送示例尺寸变化、数量变化和复核状态。
3. BOM 核对列出新增、删除、沿用及规格、版次、数量变化。可单独导入两份 UTF-8 CSV，每份最多 2 MB、2,000 行，表头为料号、名称、规格、版次、数量。每个料号只能出现一次。两份文件留在浏览器中。
4. 复核记录属于示例改模单，需人工填写。继续改动将撤销复核。离开页面前请下载记录。演示不签发生产图纸、不自动下单。

## 模型编辑与工艺评审

1. 在零件树或三维视图中点选零件。可切换五个模型，或从本机导入不超过 30 MB 的 STEP、STP、IGES、IGS 和 STL 文件。按毫米读取，STL 默认以毫米为单位。STEP 和 IGES 可选细分程度。程序保留能识别的独立实体，单个封闭体可按平面切分。修改是网格级操作，不重建 CAD 设计历史。
2. 输入尺寸、位置和角度。整机视图与零件视图共享几何。可隔离单件或展开分解视图。分解间距只用于显示。间距不会写入导出文件，零件的真实位置和旋转会写入。可用“车顶盖板上移 7.25 mm”预览并确认编辑。Ctrl+Z 和 Ctrl+Y 可撤销、重做。
3. 在特征页选取零件表面，局部添加圆台、矩形凸台、孔或凹槽。输入局部坐标可吸附到最近的表面。实体布尔运算依赖封闭且方向一致的网格。开口、非流形或过大的模型应先在 CAD 工具中整理。
4. 浇口页可添加、拖动、精调或删除多个点。路径色图沿网格边估算各区域至最近浇口的距离，灰色表示不连通。颜色范围按当前点位归一化，跨图请比较毫米数。圆柱仅代表假设的剪切残留。导出净件不保留浇口，选择含残留时执行几何并集。无法据此预测熔接痕、压力或充填时间。
5. 工艺评审导入当前可见零件的净件快照，前两个浇口对应候选 A、B。快照中的标记和缩放用于对照，不反向修改装配模型。可检查拔模角、保存材料记录、标注重点位并打印评审单。切换样例保留本页内的编辑，刷新或关闭前请导出。

[48 秒操作演示](https://hangzay.github.io/ai-mold-copilot/#video) 使用 [Prusa Research 导流罩 STEP](https://github.com/prusa3d/Original-Prusa-i3/blob/MK3S/Printed-Parts/STEP/fan-shroud.stp) 测试导入与分割。该件原为 3D 打印设计。

## 本地开发

执行 `npm run build` 后自动打包可断网打开的 `offline/AI-Mold-Copilot.html`。要改存放目录，请将相对项目根目录的路径写入本地 `.offline-target` 文件。构建会更新该目录下同名文件。预览端口为 4173 时运行 `npm run test:revision`，也可用环境变量 `HTML` 指向导出的文件做断网测试。

使用 Node.js 22.12 或更新版本，运行 `npm ci` 和 `npm run dev`。执行 `npm run build` 生成静态站点 dist。构建时从 npm 包复制几何内核及许可文件。发布时将 dist 内容同步到 gh-pages 分支根目录，保留 .nojekyll。GitHub Pages 仅用于静态样例展示。

## 浏览器测试

运行 `npx playwright install chromium --only-shell` 安装浏览器。构建后在一个终端运行 `npx vite preview --port 4173`，在另一个终端运行 `npm test`。可用环境变量 SITE_URL 检查部署后的站点，QA_DIR 指定截图和 PDF 存放位置。测试覆盖五个样例、热点、外观切换、问答、单页报告、STEP/STL、损坏文件和多种屏宽。

用 `node tests/assembly.mjs` 检查参数、零件拆分、表面取点、浇口合并和净件体积、STL 回读及视频。设置 `CAD_TEST` 为 Prusa MK3S 导流罩测试文件路径可同时验证外部 STEP、STL、IGES。运行 `node tests/import.mjs` 验证独立评审页面的三维选点、尺寸回读、分享链接、文件匹配、问答、打印和移动端。

## Qwen4 Max 讲解和本机实时问答

公开站展示 [Qwen4 Max](https://help.aliyun.com/zh/model-studio/qwen4-max) 生成并经校订的样例讲解，常用问答和指令由浏览器本地匹配。公开站不提供实时接口，不需要密钥。

本机实时版须先构建静态站点，并在终端通过 `MOLD_KEY_FILE` 指向保存在仓库外的百炼 CSV（两列键值对，包含 apiKey 和 openAiCompatible）。也可在服务端环境设置 `MOLD_API_KEY` 和 `MOLD_COMPLETIONS_URL`。勿在仓库、前端变量或网页中保存凭据。

运行 `node server/local.mjs` 并打开 [本机评审工作台](http://127.0.0.1:8787/#review/gt)。如果需要读取系统代理环境变量，可在支持该参数的 Node.js 版本中加 `--use-env-proxy`。服务仅监听本机回环地址，限定同源请求。使用完按 Ctrl+C 停止。请勿转发端口或部署到公网。

本机实时提问和主动请求推荐切面会使用百炼账户额度。拆分推荐发送尺寸、目标件数、切面候选及其截面积、轮廓、碎块、体积占比摘要。编辑复核发送选中零件尺寸、操作次数、浇口直径及残留高度。工艺评审提问时提供包围盒与面数、材料及工艺资料、标注摘要、问题和最近两轮问答。文件名与文件内容均留在浏览器。建议先脱敏。模型建议须人工复核。

用环境变量 CAD_TEST 指向 Prusa 导流罩，设置 SITE_URL 或 HTML 后运行 `node tests/split.mjs` 可检验自动与手动拆分、回读体积、编号、原件下载、撤销与重做。设置 LIVE=1 并访问本机服务可检验实时推荐。

## 流程参考与依赖

- [Manifold](https://github.com/elalish/manifold) 的 WebAssembly 内核用于封闭三角网格几何运算。浏览器本地执行，随离线文件一并打包许可。

- [Moldflow 进胶位置](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Tutorials/files/New-User-Quick-Start/Fill-Analysis-Quick-Start/LM_SET_INJ_LOCATION_TUTORIAL.html) 和 [熔接线结果](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Results/files/Fill-or-flow-results/GUID-BEEA8CE2-D25E-4A87-851E-E2068AB9D94B.html)
- [Moldex3D 充填分析](https://www.moldex3d.com/products/software/moldex3d/flow/) 和 [熔接线评估](https://www.moldex3d.com/blog/top-story/upgraded-weld-line-analysis-for-enhanced-part-appearance-and-strength/)
- [Three.js](https://github.com/mrdoob/three.js)、[Lucide](https://github.com/lucide-icons/lucide)、[occt-import-js](https://github.com/kovacsv/occt-import-js) 和 [Open CASCADE](https://github.com/Open-Cascade-SAS/OCCT)。部署包含原有 JS/WASM 文件及 licenses、kernel 目录中的许可文本。版本由 package-lock.json 固定。
