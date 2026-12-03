$ErrorActionPreference='Stop'
$src='C:\Users\Li\Desktop\智能问数产品介绍-优化建议版-最终.pptx'
$rep='D:\chatbi_medical\ppt-refine-v3\replacements.pptx'
$out='D:\chatbi_medical\ppt-refine-v3\output\智能问数产品介绍-定位与场景优化版.pptx'
$render='D:\chatbi_medical\ppt-refine-v3\final-preview'
New-Item -ItemType Directory -Force -Path (Split-Path $out),$render | Out-Null
$app=New-Object -ComObject PowerPoint.Application
$d=$app.Presentations.Open($src,$false,$false,$false)
try {
  foreach($r in @(@(11,5),@(9,4),@(8,3),@(6,2),@(5,1))){$idx=$r[0];$from=$r[1];$d.Slides.Item($idx).Delete();$d.Slides.InsertFromFile($rep,$idx-1,$from,$from)|Out-Null}
  $d.Slides.Item(12).Delete()
  for($i=2;$i -le 11;$i++){
    $s=$d.Slides.Item($i)
    foreach($sh in @($s.Shapes)){if($sh.HasTextFrame -and $sh.TextFrame.HasText -and $sh.Left -gt 850 -and $sh.Top -gt 480 -and $sh.TextFrame.TextRange.Text.Trim() -match '^\d{2}$'){$sh.Delete()}}
    $f=$s.Shapes.AddTextbox(1,874,496,32,18)
    $f.TextFrame.MarginLeft=0;$f.TextFrame.MarginRight=0;$f.TextFrame.MarginTop=0;$f.TextFrame.MarginBottom=0
    $f.TextFrame.TextRange.Text=($i-1).ToString('00');$f.TextFrame.TextRange.Font.Name='Microsoft YaHei';$f.TextFrame.TextRange.Font.Size=12
    $f.TextFrame.TextRange.Font.Color.RGB=9724006
  }
  $d.SaveAs($out,24)
  $d.Export($render,'PNG',1600,900)
  Write-Output "OUTPUT=$out; SLIDES=$($d.Slides.Count)"
} finally {$d.Close();$app.Quit()}
