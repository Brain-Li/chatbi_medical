import {Presentation,PresentationFile} from '@oai/artifact-tool';
const p=Presentation.create({slideSize:{width:1280,height:720}}),s=p.slides.add();s.background.fill='#FFFFFF';
function text(v,x,y,w,h,size=22,color='#17354B',bold=false){const z=s.shapes.add({geometry:'textbox',position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});z.text=v;z.text.style={typeface:'Microsoft YaHei',fontSize:size,color,bold,insets:0,verticalAlignment:'top',autoFit:'none'};}
function rule(x,y,w,h=1,fill='#D5E2EC'){s.shapes.add({geometry:'rect',position:{left:x,top:y,width:w,height:h},fill,line:{fill:'none',width:0}});}
text('客户常见问题',72,48,1136,64,42,'#17354B',true);
rule(72,131,59,5,'#1260AA');
text('关于准确率、问题处理、指标口径及与现有 BI 的配合。',72,162,1136,48,23,'#668094');
const blocks=[
{x:78,y:250,q:'准确率是多少？安装后即可达到吗？',a:'以 CMP 场景为例，问数准确率 ≥90%。\n客户环境需完成数据接入、指标与知识配置，\n再用实际业务问题联合评测。'},
{x:675,y:250,q:'结果出错怎么办，谁负责处理？',a:'核查数据来源、筛选条件和指标口径，\n按数据、配置或生成解析问题定位。\n双方按约定职责处理，关键决策保留人工复核。'},
{x:78,y:465,q:'不同部门的指标口径不一致怎么办？',a:'建立统一指标目录及负责人。\n确需保留不同口径时，明确适用部门、\n定义和使用范围，避免混用。'},
{x:675,y:465,q:'已有 BI，为什么还需要智能问数？',a:'BI 承担固定报表和稳定监控。\n智能问数补充临时查询、多轮追问和探索分析，\n复用已有数据平台。'}];
for(const b of blocks){text(b.q,b.x,b.y,532,48,26,'#1260AA',true);text(b.a,b.x,b.y+67,532,126,22);}
rule(640,248,1,377);rule(78,438,1126);
text('10',1165,663,43,24,16,'#668094');
await(await PresentationFile.exportPptx(p)).save('D:/chatbi_medical/ppt-faq-final/faq.pptx');
