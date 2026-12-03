import {Presentation,PresentationFile} from '@oai/artifact-tool';
const p=Presentation.create({slideSize:{width:1280,height:720}}),s=p.slides.add();s.background.fill='#FFFFFF';
const ink='#17354B',blue='#1260AA',muted='#668094';
function text(v,x,y,w,h,size=23,color=ink,bold=false){let z=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});z.text=v;z.text.style={typeface:'Microsoft YaHei',fontSize:size,color,bold,insets:0,verticalAlignment:'top',autoFit:'none'};}
function rule(x,y,w,h=1,fill='#D5E2EC'){s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill,line:{fill:'none',width:0}});}
text('产品定位（二）：品类、互补关系与差异化',72,48,1140,64,40,ink,true);rule(72,131,59,5,blue);
text('在既有数据体系上提供自然语言分析入口，承接高频、临时、需连续追问的业务分析。',72,162,1136,56,23,muted);
const cols=[
{x:78,h:'产品品类',t:'企业级智能问数 / 对话式 BI',b:'连接企业授权数据集与知识内容\n以自然语言查询与探索数据\n提供数据解释与报告生成',end:'数据与知识需结合业务配置'},
{x:470,h:'替代与补充',t:'承接临时查询，补充现有 BI',b:'替代部分重复人工取数\n补充探索分析与多轮追问\n保留数仓、主数据与固定报表',end:'复用客户已有数据体系'},
{x:862,h:'差异化方向',t:'面向企业部署与治理需求',b:'私有化部署，数据不出域\n集团级部署及权限治理\n集成既有平台，配置行业指标包',end:'按现场架构确定集成范围'}];
for(const c of cols){text(c.h,c.x,260,335,44,29,blue,true);text(c.t,c.x,326,335,68,22,ink,true);rule(c.x,409,335);text(c.b,c.x,440,335,135,22);text(c.end,c.x,595,335,42,20,muted);}
rule(441,258,1,370);rule(833,258,1,370);
text('长安项目：与既有数据平台集成。数据集、指标口径和知识配置需结合客户环境共建。',78,660,1080,28,17,muted);
await(await PresentationFile.exportPptx(p)).save('D:/chatbi_medical/ppt-refine-v4/positioning.pptx');
