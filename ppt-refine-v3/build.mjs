import fs from 'node:fs/promises';
import {Presentation,PresentationFile} from '@oai/artifact-tool';
const p=Presentation.create({slideSize:{width:1280,height:720}});
const C={ink:'#17354B',blue:'#1260AA',muted:'#668094',rule:'#D5E2EC',pale:'#EDF5FC'};
function text(s,v,x,y,w,h,size=24,color=C.ink,bold=false){const z=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});z.text=v;z.text.style={typeface:'Microsoft YaHei',fontSize:size,color,bold,insets:0,verticalAlignment:'top',autoFit:'none'};return z;}
function rule(s,x,y,w,h=1,fill=C.rule){s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill,line:{fill:'none',width:0}});}
function slide(title,sub){const s=p.slides.add();s.background.fill='#FFFFFF';text(s,title,72,48,1140,64,42,C.ink,true);rule(s,72,131,59,5,C.blue);text(s,sub,72,162,1136,56,23,C.muted);return s;}
function section(s,label,body,x,y,w){text(s,label,x,y,w,40,28,C.blue,true);text(s,body,x,y+53,w,104,23);}

// 原第5页：保留完整定位，按四项清晰展开。
let s=slide('产品定位：企业级智能问数 / 对话式 BI','面向高频、临时、需连续追问的业务分析，在既有数据体系上提供自然语言分析入口。');
section(s,'目标客户','集团及多业务单元企业\n覆盖经营监控、异常归因、专题复盘\n业务人员自助使用，数据团队共建治理',78,254,525);
section(s,'产品品类','企业级智能问数 / 对话式 BI\n连接授权数据集与知识内容\n提供数据查询、解释与报告生成',675,254,525);
section(s,'替代与补充','承接部分重复人工取数与临时查询\n补充 BI 的探索分析和多轮追问\n保留数仓、主数据与固定报表体系',78,454,525);
section(s,'差异化方向','私有化部署与数据不出域\n集团级部署及权限治理\n集成既有数据平台，配置行业指标包',675,454,525);
rule(s,640,254,1,350);
text(s,'长安项目：与既有数据平台集成。数据集、指标口径和知识配置需结合客户环境共建。',78,656,1070,28,17,C.muted);

// 原第6页：按跨行业业务场景划分，而非按行业或工具岗位划分。
s=slide('目标客户：三类通用业务问数场景','按业务任务选择使用者；同一场景可用于制造、零售、服务等不同行业。');
const columns=[{x:78,t:'经营监控',role:'业务负责人 / 运营人员',q:'本月目标完成情况如何？\n哪些区域、产品或渠道偏离计划？',v:'查看趋势与目标差距\n定位需要跟进的业务单元'},
{x:470,t:'异常归因',role:'运营人员 / 数据分析师',q:'收入、成本或转化率为何变化？\n主要变化来自哪些维度？',v:'按时间、区域、对象连续追问\n缩小排查范围并验证业务假设'},
{x:862,t:'专题分析与复盘',role:'业务负责人 / 专题分析师',q:'活动、产品或客户专题表现如何？\n有哪些变化值得进一步核查？',v:'汇总专题指标与关键变化\n生成可复核的分析摘要'}];
for(const c of columns){text(s,c.t,c.x,256,335,45,29,C.blue,true);text(s,c.role,c.x,313,335,35,20,C.muted);rule(s,c.x,363,335);text(s,'典型业务问题',c.x,386,335,30,20,C.blue,true);text(s,c.q,c.x,430,335,80,22);text(s,c.v,c.x,551,335,75,22,C.ink,true);}
rule(s,441,256,1,367);rule(s,833,256,1,367);
text(s,'共同前提：有可用业务数据和指标负责人；数据团队负责接入、口径与权限，业务人员参与验收。',78,660,1080,28,17,C.muted);

// 原第8页：吸收原第12页的上线投入与试点建议。
s=slide('上线共建：明确客户投入与阶段产出','从一个业务域开始；接入、指标和知识配置完成后，联合评测再逐步扩展。');
const steps=[['01  确定范围','选择高频问题与数据源','业务：确认问题与预期答案','产出：试点问题清单'],['02  接入与授权','对接平台，划定权限','数据 / IT：接口与授权','产出：授权数据集'],['03  口径与知识','对齐指标、维度和术语','指标负责人：确认口径','产出：指标目录与知识配置'],['04  联合验收','核对结果、修正并复测','业务 + 数据：复核确认','产出：验收结论与问题清单']];
steps.forEach((r,i)=>{const x=78+i*290;text(s,r[0],x,260,260,42,27,C.blue,true);text(s,r[1],x,325,256,68,22);text(s,r[2],x,410,256,72,20,C.muted);rule(s,x,505,253);text(s,r[3],x,530,256,72,21,C.ink,true)});
text(s,'先选 10–20 道典型问题用于试点摸底；正式验收另行约定样本范围、判分标准和通过条件。',78,632,1080,32,19,C.blue,true);
text(s,'团队投入主要在接入、口径、授权和验收；实施周期与人天在数据源及试点范围确认后评估。',78,671,1080,25,17,C.muted);

// 原第9页与第12页：准确率、口径与责任只讲一遍。
s=slide('可信与验收：准确率、口径和责任边界','CMP 问数准确率用于说明该场景的现有口径；客户上线前需用真实业务问题联合复测。');
text(s,'90%',78,260,380,120,96,C.blue,true);text(s,'问数准确率（CMP 问数）',82,407,402,45,27,C.ink,true);
text(s,'适用范围：CMP 问数\n客户数据与题型变化后需复测\n样本量、判分标准及版本需补充',82,478,410,116,22,C.muted);
rule(s,535,246,1,360);
section(s,'口径冲突如何处理？','统一指标目录、时间口径和责任人；\n冲突经业务与数据负责人确认后再开放。',578,248,630);
section(s,'结果出错如何处理？','按数据、指标、权限和生成解析定位；\n双方按职责边界与约定协同整改。',578,387,630);
section(s,'如何复核并验收？','展示来源、筛选条件和指标解释；\n关键决策人工复核，按约定样本与标准验收。',578,526,630);

// 原第11页：先说明具体场景、分析动作及需求单位，再给工时对比。
s=slide('云资源成本分析：定位费用上涨的原因','示例场景：月度费用复盘时，业务负责人发现云费用上涨，需要云运营与分析师定位原因。');
text(s,'业务问题',78,238,150,35,24,C.blue,true);text(s,'哪些业务、产品或资源类型贡献了增量？是用量、单价，还是资源闲置导致？',248,238,950,65,23);
text(s,'分析过程',78,316,150,35,24,C.blue,true);text(s,'比较本月与上月 → 按业务和资源类型拆解 → 核对用量、单价与利用率 → 人工确认优化动作',248,316,950,66,22);
rule(s,78,398,1124);
text(s,'示意测算 · 非客户实绩',78,418,395,32,22,C.blue,true);
text(s,'假设每月 20 项费用分析需求（每项为一次完整分析任务，含多轮追问）',78,459,1124,32,20,C.muted);
const rows=[['对比项','传统流程（示例）','智能问数（示例）'],['需求处理方式','20 项均提交分析师','14 项自助完成；6 项转分析师'],['首次响应','约 2 个工作日','自助问题约 15 分钟'],['分析师工时 / 月','20 项 × 2 小时 = 40 小时','6 项 × 1.5 小时 = 9 小时']];
const tb=s.tables.add({rows:4,columns:3,left:78,top:507,width:1124,height:140,columnWidths:[230,394,500],values:rows});
tb.borders.assign({fill:C.rule,width:0.7,style:'solid'});
for(let r=0;r<4;r++)for(let c=0;c<3;c++){const ce=tb.getCell(r,c);ce.fill=r===0?C.pale:'#FFFFFF';ce.text.style={typeface:'Microsoft YaHei',fontSize:19,bold:r===0,color:r===0?C.blue:C.ink};}
text(s,'示例节省 31 小时 / 月；仅计重复分析处理工时，未计共建与治理投入，需用客户实际数据复测。',78,672,1100,28,17,'#A65C0B',true);
for(const sl of p.slides.items)sl.speakerNotes.text='内容依据用户提供的PPT及本轮修改要求。90%为用户确认的CMP问数口径。云资源成本分析数字为明确标注的示意测算，不代表客户实绩。';
await (await PresentationFile.exportPptx(p)).save('D:/chatbi_medical/ppt-refine-v3/replacements.pptx');
console.log('Created 5 editable replacement slides.');

