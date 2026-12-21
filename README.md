# AI Mold Copilot

[在线演示](https://hangzay.github.io/ai-mold-copilot/) · [跑车外壳评审](https://hangzay.github.io/ai-mold-copilot/#review/gt) · [盾牌 STEP 预览](https://hangzay.github.io/ai-mold-copilot/#model/example)

面向玩具注塑工程师的开模前评审演示。免登录，支持电脑和手机。

## 体验

1. 选择 GT 跑车外壳、盾牌、肩甲、跑车前盖或卡车窗框。青色圆点标进胶点，橙色标识潜在熔接痕。
2. 在同一视角对比两种方案。改变关注的外观面，查看助手如何调整建议，也可展开看单一方案。
3. 用本地问答了解判断依据，填写工程师备注并打印或另存为 PDF。链接只包含案例和外观面选择。
4. 自选 STEP、STP 或 STL 文件进行浏览器本地解析。可旋转缩放、查看网格和包围盒、填写材料及工艺资料、导出清单。STL 假定为毫米。自带盾牌是独立、简化的几何示例。

图片与风险位置均为原创概念示意。五个样例使用预设资料和规则判断，不运行真实注塑求解，不代表品牌实物工艺。自选文件仅用于预览，浏览器不会把 CAD 模型上传到服务器。请用现场工艺、真实求解结果与试模记录核实工程决定。

## 本地开发

使用 Node.js 22.12 或更新版本，运行 `npm ci` 和 `npm run dev`。执行 `npm run build` 生成静态站点 dist。构建时从 npm 包复制几何内核及许可文件。发布时将 dist 内容同步到 gh-pages 分支根目录，保留 .nojekyll。GitHub Pages 仅用于静态样例展示。

## 浏览器测试

运行 `npx playwright install chromium --only-shell` 安装浏览器。构建后在一个终端运行 `npx vite preview --port 4173`，在另一个终端运行 `npm test`。可用环境变量 SITE_URL 检查部署后的站点，QA_DIR 指定截图和 PDF 存放位置。测试覆盖五个样例、热点、外观切换、问答、单页报告、STEP/STL、损坏文件和多种屏宽。

## 可选的联网问答

当前公开站点不使用云端模型或密钥。默认推荐 [Qwen3.7-Max](https://help.aliyun.com/zh/model-studio/qwen3-7-max)。服务端适配器接受兼容 OpenAI Chat Completions 的完整 HTTPS 端点，只发送样例摘要、关注面和用户问题。该模型只解释评审资料，不负责计算流动或预测缺陷。

在受控服务端配置 MOLD_COMPLETIONS_URL、MOLD_API_KEY 及可选的 MOLD_MODEL，再启动 `node server/assistant.mjs`。该适配器只监听 127.0.0.1:8787。生产环境需要通过自有服务网关为 POST /api/assistant 设置用户鉴权、限流与请求预算。前端构建时可用 VITE_ASSISTANT_URL 指定同源代理路径，跨域部署还要配置来源白名单。请勿把密钥放进任何 VITE_ 变量、静态文件或仓库。接口报错时会回退本地回答。

## 流程参考与依赖

- [Moldflow 进胶位置](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Tutorials/files/New-User-Quick-Start/Fill-Analysis-Quick-Start/LM_SET_INJ_LOCATION_TUTORIAL.html) 和 [熔接线结果](https://help.autodesk.com/cloudhelp/2026/ENU/MoldflowAdviser-CLC-Results/files/Fill-or-flow-results/GUID-BEEA8CE2-D25E-4A87-851E-E2068AB9D94B.html)
- [Moldex3D 充填分析](https://www.moldex3d.com/products/software/moldex3d/flow/) 和 [熔接线评估](https://www.moldex3d.com/blog/top-story/upgraded-weld-line-analysis-for-enhanced-part-appearance-and-strength/)
- [Three.js](https://github.com/mrdoob/three.js)、[Lucide](https://github.com/lucide-icons/lucide)、[occt-import-js](https://github.com/kovacsv/occt-import-js) 和 [Open CASCADE](https://github.com/Open-Cascade-SAS/OCCT)。部署包含原有 JS/WASM 文件及 licenses、kernel 目录中的许可文本。版本由 package-lock.json 固定。
