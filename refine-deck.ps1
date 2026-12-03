$ErrorActionPreference = 'Stop'

$source = 'C:\Users\Li\Desktop\智能问数产品介绍1112.pptx'
$output = 'C:\Users\Li\.codex\visualizations\2026\11\23\01a20648-5ad6-7522-bb36-6f05f8bb8d6b\deck-output\智能问数产品介绍-优化建议版-最终.pptx'

function Get-Rgb([string]$hex) {
    $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
    return [int]($c.R + 256 * $c.G + 65536 * $c.B)
}

function Add-Rect($slide, [double]$x, [double]$y, [double]$w, [double]$h, [string]$fill) {
    $s = $slide.Shapes.AddShape(1, $x, $y, $w, $h)
    $s.Fill.ForeColor.RGB = Get-Rgb $fill
    $s.Line.Visible = 0
    return $s
}

function Add-Rule($slide, [double]$x, [double]$y, [double]$w, [double]$h = 1, [string]$fill = '#D5E2EC') {
    return Add-Rect $slide $x $y $w $h $fill
}

function Add-Text($slide, [string]$value, [double]$x, [double]$y, [double]$w, [double]$h,
    [double]$size = 18, [string]$color = '#26465D', [bool]$bold = $false, [int]$align = 1) {
    $s = $slide.Shapes.AddTextbox(1, $x, $y, $w, $h)
    $s.TextFrame.MarginLeft = 0
    $s.TextFrame.MarginRight = 0
    $s.TextFrame.MarginTop = 0
    $s.TextFrame.MarginBottom = 0
    $s.TextFrame.WordWrap = -1
    $s.TextFrame.AutoSize = 0
    $s.TextFrame.VerticalAnchor = 3
    $s.TextFrame.TextRange.Text = $value.Replace("`n", "`r")
    $s.TextFrame.TextRange.Font.Name = 'Microsoft YaHei'
    $s.TextFrame.TextRange.Font.Size = $size
    $s.TextFrame.TextRange.Font.Bold = $bold
    $s.TextFrame.TextRange.Font.Color.RGB = Get-Rgb $color
    $s.TextFrame.TextRange.ParagraphFormat.Alignment = $align
    return $s
}

function Add-PageHeader($slide, [string]$title, [string]$subtitle) {
    Add-Text $slide $title 54 38 852 50 32 '#17354B' $true | Out-Null
    Add-Rule $slide 54 98 44 4 '#1260AA' | Out-Null
    Add-Text $slide $subtitle 54 116 852 38 18 '#668094' | Out-Null
}

function Add-Footer($slide, [int]$page) {
    $existing = $null
    foreach ($sh in $slide.Shapes) {
        if ($sh.HasTextFrame -and $sh.TextFrame.HasText -and $sh.Left -gt 850 -and $sh.Top -gt 480) {
            if ($sh.TextFrame.TextRange.Text.Trim() -match '^\d{2}$') { $existing = $sh; break }
        }
    }
    if ($null -eq $existing) { $existing = $slide.Shapes.AddTextbox(1, 872, 495, 34, 20) }
    $existing.Left = 872; $existing.Top = 495; $existing.Width = 34; $existing.Height = 20
    $existing.TextFrame.MarginLeft = 0; $existing.TextFrame.MarginRight = 0
    $existing.TextFrame.MarginTop = 0; $existing.TextFrame.MarginBottom = 0
    $existing.TextFrame.TextRange.Text = $page.ToString('00')
    $existing.TextFrame.TextRange.Font.Name = 'Microsoft YaHei'
    $existing.TextFrame.TextRange.Font.Size = 12
    $existing.TextFrame.TextRange.Font.Color.RGB = Get-Rgb '#668094'
    $existing.TextFrame.TextRange.ParagraphFormat.Alignment = 3
}

$app = New-Object -ComObject PowerPoint.Application
$presentation = $app.Presentations.Open($source, $false, $false, $false)
try {
    if ($presentation.Slides.Count -ne 14) { throw "Expected 14 source slides; found $($presentation.Slides.Count)" }
    $originalSlides = @()
    for ($i = 1; $i -le $presentation.Slides.Count; $i++) { $originalSlides += $presentation.Slides.Item($i) }

    # Rebuild page 5 as three role-specific use cases plus concise positioning.
    $s = $originalSlides[4]
    while ($s.Shapes.Count -gt 0) { $s.Shapes.Item($s.Shapes.Count).Delete() }
    $s.Background.Fill.ForeColor.RGB = Get-Rgb '#FFFFFF'
    Add-PageHeader $s '目标客户：三类岗位的高频用数需求' '面向集团及多业务单元企业，在既有数据平台上提供探索式分析入口。'

    $columns = @(
        @{X=58; Title='业务运营'; Scene=('云资源成本为何上升？' + [char]10 + '哪些区域或产品需要跟进？'); Value="自助查看进展`n按产品、区域定位异常"},
        @{X=350; Title='数据分析师'; Scene=('收入波动由哪些维度驱动？' + [char]10 + '能否继续拆到区域与产品？'); Value="从重复取数转向验证假设`n把时间留给深入分析"},
        @{X=642; Title='BI / 数据开发'; Scene=('哪些临时查询反复出现？' + [char]10 + '哪些报表值得沉淀复用？'); Value="承接高频临时问数`n聚焦数据模型与平台建设"}
    )
    foreach ($col in $columns) {
        Add-Text $s $col.Title $col.X 190 250 36 22 '#1260AA' $true | Out-Null
        Add-Rule $s $col.X 234 238 1 '#D5E2EC' | Out-Null
        Add-Text $s '典型场景' $col.X 252 238 24 14 '#668094' $true | Out-Null
        Add-Text $s $col.Scene $col.X 282 250 64 15 '#26465D' $false | Out-Null
        Add-Text $s '产品支持' $col.X 361 238 24 14 '#1260AA' $true | Out-Null
        Add-Text $s $col.Value $col.X 390 250 54 15 '#17354B' $true | Out-Null
    }
    Add-Rule $s 324 190 1 260 '#D5E2EC' | Out-Null
    Add-Rule $s 616 190 1 260 '#D5E2EC' | Out-Null
    Add-Rect $s 54 462 800 48 '#EDF5FC' | Out-Null
    Add-Text $s '定位与差异' 70 470 110 27 15 '#1260AA' $true | Out-Null
    Add-Text $s '补充现有 BI 的临时问数；支持数据不出域、集团级部署、对接既有平台与行业指标包。' 190 468 650 32 15 '#17354B' $true | Out-Null

    # Replace page 8's repeated capability summary with an implementation path.
    $s = $originalSlides[7]
    while ($s.Shapes.Count -gt 0) { $s.Shapes.Item($s.Shapes.Count).Delete() }
    $s.Background.Fill.ForeColor.RGB = Get-Rgb '#FFFFFF'
    Add-PageHeader $s '上线共建：从数据接入到联合验收' '先选一个业务域跑通闭环；数据团队投入和实施周期按现场范围评估。'
    $steps = @(
        @{X=58; N='01'; Title='确定场景'; Body="选择高频业务问题`n盘点数据源与优先级"; Out='产出：试点范围'},
        @{X=274; N='02'; Title='接入与授权'; Body="对接现有数据平台`n确认角色与访问边界"; Out='产出：授权数据范围'},
        @{X=490; N='03'; Title='统一口径'; Body="梳理指标、维度与术语`n准备必要知识材料"; Out='产出：指标与知识配置'},
        @{X=706; N='04'; Title='联合评测'; Body="准备典型问题和答案`n复核结果并定位问题"; Out='产出：验收与扩展建议'}
    )
    Add-Rule $s 114 220 730 3 '#A9CDED' | Out-Null
    foreach ($step in $steps) {
        $dot = $s.Shapes.AddShape(9, $step.X + 9, 203, 34, 34)
        $dot.Fill.ForeColor.RGB = Get-Rgb '#1260AA'; $dot.Line.Visible = 0
        Add-Text $s $step.N ($step.X + 9) 206 34 27 14 '#FFFFFF' $true 2 | Out-Null
        Add-Text $s $step.Title $step.X 258 190 32 20 '#1260AA' $true | Out-Null
        Add-Text $s $step.Body $step.X 302 190 66 15 '#26465D' $false | Out-Null
        Add-Rule $s $step.X 382 185 1 '#D5E2EC' | Out-Null
        Add-Text $s $step.Out $step.X 394 190 42 14 '#17354B' $true | Out-Null
    }
    Add-Rect $s 54 458 800 52 '#EDF5FC' | Out-Null
    Add-Text $s '客户团队投入' 70 466 125 28 15 '#1260AA' $true | Out-Null
    Add-Text $s '数据平台接口人、指标口径负责人、权限负责人；知识材料按试点范围逐步补齐。' 202 464 640 32 15 '#17354B' $true | Out-Null
    Add-Text $s '95% 为当前口径；客户数据、指标和权限配置完成后，需按双方确认的样本与标准复测。' 58 516 818 17 11 '#668094' | Out-Null

    # Remove the standalone role slide after its content has moved to page 5.
    $originalSlides[5].Delete()

    # Tell the story in this order: capabilities, implementation, scenarios,
    # trust and governance, quantified examples, then customer questions.
    $desired = @(
        $originalSlides[0], $originalSlides[1], $originalSlides[2], $originalSlides[3],
        $originalSlides[4], $originalSlides[6], $originalSlides[7], $originalSlides[9],
        $originalSlides[8], $originalSlides[10], $originalSlides[11], $originalSlides[12],
        $originalSlides[13]
    )
    for ($i = 0; $i -lt $desired.Count; $i++) { $desired[$i].MoveTo($i + 1) }

    for ($i = 2; $i -le 12; $i++) { Add-Footer $presentation.Slides.Item($i) ($i - 1) }

    $presentation.SaveAs($output, 24)
    Write-Output "OUTPUT=$output"
    Write-Output "SLIDES=$($presentation.Slides.Count)"
}
finally {
    $presentation.Close()
    $app.Quit()
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($presentation)
    [void][Runtime.InteropServices.Marshal]::ReleaseComObject($app)
}
