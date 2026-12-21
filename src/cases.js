// Coordinates refer to the unscaled image. Spots are authored review examples only.
export const cases=[
 {id:'gt',name:'GT 跑车外壳',type:'车门外观',desc:'接痕能避开车门正面吗？',face:['车门正面','车身底沿'],gate:['车尾内侧','底边内侧'],
  path:'熔体绕过侧窗后可能再次汇合。外观评审时，先检查车门中部有没有连续可见的接痕。',
  check:'确认底沿在装配后是否外露，并检查前端充填和排气。',spot:[[56,53,16,9],[57,66,15,79]],point:[[95,53],[49,68]]},
 {id:'shield',name:'机甲盾牌',type:'观察孔分流',desc:'塑料绕过观察孔后在哪里汇合？',face:['盾面中央','观察孔上方'],gate:['上沿','侧边'],
  path:'观察孔把流动前沿分开。重点看孔边汇合位置与盾面中央装饰区的距离。',
  check:'检查观察孔两角和尖端的充填情况，试模时同时检查装饰区的光泽。',spot:[[42,54,22,10],[53,17,13,96]],point:[[52,11],[28,52]]},
 {id:'shoulder',name:'机甲肩甲',type:'曲面与长槽',desc:'如何保留肩甲顶部的完整光泽？',face:['肩甲顶面','后侧边缘'],gate:['内缘','后缘'],
  path:'肩甲的开槽会改变流动路径。曲面反光可能让细小的接痕更容易被看见。',
  check:'在统一光源下转动实物，检查长槽端部与后侧装配面。',spot:[[49,27,14,57],[82,50,12,-12]],point:[[26,65],[79,63]]},
 {id:'hood',name:'跑车前盖',type:'双开孔外观',desc:'进胶方向会影响前盖中部吗？',face:['前盖中部','后缘'],gate:['前缘','后缘'],
  path:'两排通风口和中间棱线可能改变熔体的汇合位置。需要对照前盖中部的装饰要求。',
  check:'复核通风口末端是否充满，确认后缘在装配后能否遮挡。',spot:[[47,52,17,21],[71,36,14,92]],point:[[33,75],[44,27]]},
 {id:'frame',name:'卡车窗框',type:'细柱与窗孔',desc:'细窗柱和横梁，哪处先检查？',face:['中间窗柱','下横梁'],gate:['下沿','侧柱'],
  path:'双窗孔会造成分流。细窗柱既是外观面，也是需要关注局部强度的部位。',
  check:'核对窗柱与横梁交界处的外观，结构强度需单独验证。',spot:[[40.5,42,14,7],[59,57,14,90]],point:[[46,80],[13,46]]}
]
export function decision(p,focus){
 const both=focus==='both',i=focus==='B'?1:0, chosen=i?'A':'B'
 return {area:both?p.face.join('、'):p.face[i],title:both?'两套方案均需复核':'优先复核方案 '+chosen,
 reason:both?'两个区域都需要保持外观完整。示意图中，A、B 各有一处风险落在重点区域，建议补充第三种进胶方案。':
 '方案 '+chosen+' 的示意风险区位于'+p.face[1-i]+'，避开了重点检查的'+p.face[i]+'。请确认该位置能否接受接痕。',chosen:both?'':chosen}
}
export function actionFor(p,q) {
 const msg=q.replace(/[\s，。！、]/g,'')
 if(!msg||/[?？]|如果|假如|能否|怎么|如何|不要切换|不想|不用|不要打开|不需要/.test(msg))return null
 if(/^(请|帮我|请帮我)?(生成|打开|查看|预览)(一份|一页|本次|当前|我的)?(评审单|评审报告|报告)$/.test(msg))return {report:true}
 if(/^(请|帮我|请帮我)?(切换到|换成|切到|打开|看看)/.test(msg)){
  const next=cases.find(c=>msg.includes(c.name)||msg.includes(c.name.slice(-2)))
  if(next&&next.id!==p.id)return {next:next.id}
 }
 const terms={gt:[/车门|门板/,/底沿|底边|下沿/],shield:[/中央|正面|中心/,/上方|上部/],shoulder:[/顶面|顶部/,/后侧|后缘/],hood:[/中部|中间|中央/,/后缘|后边/],frame:[/窗柱|细柱|中柱/,/横梁|下梁/]}[p.id]
 const [a,b]=terms.map(regex=>regex.test(msg))
 if(/两处都|两个区域都|两边都|全部检查|都不能有|都要检查|都很重要|也要检查|也外露|也不能有/.test(msg))return {area:'both'}
 if((a||b)&&/检查|关注|不能有|不允许|只看|优先看|重点|切换到|改为|改成/.test(msg))return {area:a&&b?'both':a?'A':'B'}
 return null
}
export function explain(p,focus,q){
 const d=decision(p,focus), a=p.face[0],b=p.face[1]
 if(/文件|格式|模型|导入|上传/i.test(q))return '打开“导入模型”，在本地选择 STEP、STP 或 STL。可调整尺寸、在三维表面标注两套进胶方案和重点位、记录接痕并输出评审单。自选模型不会套用样例接痕。'
 if(/两个区域|两处|都要|都不|都很|不能接受|都关注/.test(q))return decision(p,'both').reason
 if(/(区别|差异|对比)/.test(q))return '方案 A 从'+p.gate[0]+'进胶，示意接痕在'+a+'。方案 B 从'+p.gate[1]+'进胶，位置变为'+b+'。'+d.title+'。'
 if(/(准确|精度|可信吗|真的|误差|求解|真实|仿真值|压力|时间|多久|几秒|百分|成本|节省|钱|报价|收[费入])/.test(q))return '当前是预设示意，不能从图上得出精度、周期或费用。建议用同版试模件核对风险区，再记录修模、试机和材料成本。'
 if(/(试模|检查|复核|验证|质检|实物|怎么做|下一步|注意)/.test(q))return '先在试模件上对照'+a+'和'+b+'，记录漏报、误报与实物照片。'+p.check
 if(/(材料|牌号|温度|ABS|PC|PP|参数|条件|资料|缺少|提供|补充|输入)/i.test(q))return '本例用 ABS 示意。工程计算还需具体牌号、熔体温度、模温、注射时间、浇口类型和尺寸。只改变进胶位置，其余条件应保持可比。'
 if(/(气穴|排气|缩水|缩痕|翘曲|变形|短射|冷却)/.test(q))return '当前仅示意熔接痕。气穴、充填不足、缩痕或翘曲需结合实际几何与相应分析结果分别判断，无法由橙色标记推出。'
 if(/(浇口|进胶点|进胶位置|从哪里|入口)/.test(q))return '青色圆点表示候选进胶位置。A 从'+p.gate[0]+'进胶，B 从'+p.gate[1]+'进胶。'+p.path
 if(/(什么是|原因|形成|原理|为什么有|接痕是什么|熔接线|汇合|橙色)/.test(q))return '两股熔融塑料汇合时，可能留下可见的线状痕迹。橙色表示要检查的区域，实际可见性还受温度、材料和表面处理影响。'+p.path
 if(/(推荐|哪个|选择|选哪|对比|差异|区别|[AaBb]|好|建议|为什么|方案|改图|风险|接痕|结论|避开|优先)/.test(q)||p.face.some(f=>q.includes(f)))return d.title+'。'+d.reason+' '+p.check
 return '本地助手只回答本次开模评审中的问题。可以问“为什么优先看这个方案”“还缺哪些参数”或“试模时怎么检查”。'
}
