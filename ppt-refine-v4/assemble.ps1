$ErrorActionPreference='Stop'
$root='D:\chatbi_medical\ppt-refine-v4'
New-Item -ItemType Directory -Force -Path "$root\preview","$root\output" | Out-Null
$app=New-Object -ComObject PowerPoint.Application
$d=$app.Presentations.Open('C:\Users\Li\Desktop\智能问数产品介绍-定位与场景优化版.pptx',$false,$false,$false)
try{
 if($d.Slides.Count -ne 12){throw 'Unexpected slide count'}
 $d.Slides.Item(6).MoveTo(5)
 foreach($sh in $d.Slides.Item(5).Shapes){if($sh.HasTextFrame -and $sh.TextFrame.HasText){
  if($sh.TextFrame.TextRange.Text -eq '目标客户：三类通用业务问数场景'){$sh.TextFrame.TextRange.Text='产品定位（一）：目标客户与业务场景'}
  if($sh.TextFrame.TextRange.Text -like '按业务任务选择使用者*'){$sh.TextFrame.TextRange.Text='面向集团及多业务单元企业，按通用业务场景匹配使用者，覆盖制造、零售、服务等行业。'}
 }}
 $d.Slides.Item(6).Delete()
 $d.Slides.InsertFromFile("$root\positioning.pptx",5,1,1)|Out-Null
 foreach($sh in $d.Slides.Item(7).Shapes){if($sh.HasTextFrame -and $sh.TextFrame.HasText -and $sh.TextFrame.TextRange.Text -eq '问数、问答、报告覆盖主要用数任务'){$sh.TextFrame.TextRange.Text='产品核心功能：问数、问答与报告'}}
 $d.Slides.Item(10).MoveTo(8)
 $d.Slides.Item(11).MoveTo(9)
 for($i=2;$i -le 11;$i++){
  $s=$d.Slides.Item($i);$f=$null
  foreach($sh in $s.Shapes){if($sh.HasTextFrame -and $sh.TextFrame.HasText -and $sh.Left -gt 850 -and $sh.Top -gt 480 -and $sh.TextFrame.TextRange.Text.Trim() -match '^\d{2}$'){$f=$sh;break}}
  if($null -eq $f){$f=$s.Shapes.AddTextbox(1,874,496,32,18);$f.TextFrame.MarginLeft=0;$f.TextFrame.MarginRight=0;$f.TextFrame.MarginTop=0;$f.TextFrame.MarginBottom=0}
  $f.TextFrame.TextRange.Text=($i-1).ToString('00');$f.TextFrame.TextRange.Font.Name='Microsoft YaHei';$f.TextFrame.TextRange.Font.Size=12;$f.TextFrame.TextRange.Font.Color.RGB=9732198
  if($i -eq 4){$f.TextFrame.TextRange.Font.Color.RGB=15519145}
 }
 $d.SaveAs("$root\candidate.pptx",24)
 $d.Export("$root\preview",'PNG',1600,900)
 for($i=1;$i -le 12;$i++){$title=@($d.Slides.Item($i).Shapes | Where-Object {$_.HasTextFrame -and $_.TextFrame.HasText})[0].TextFrame.TextRange.Text;Write-Output("${i}: $title")}
}finally{$d.Close();$app.Quit()}
