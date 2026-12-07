param([switch]$SkipBuild)
$ErrorActionPreference = "Stop"
# 同步 kage-editor 构建产物到 web/public/kage-editor, 并注入主题还原 CSS
# 用法: powershell -File web/analysis/sync_kage_editor.ps1 [-SkipBuild]

$editorDir = "D:\kage-editor-master"
$buildDir = Join-Path $editorDir "build"
$dest = Join-Path $PSScriptRoot "..\public\kage-editor"
$dest = (Resolve-Path $dest).Path

if (-not $SkipBuild) {
    Push-Location $editorDir
    npm run build | Out-Null
    Pop-Location
}

if (-not (Test-Path (Join-Path $buildDir "index.html"))) { throw "没有构建产物: $buildDir" }

Copy-Item (Join-Path $buildDir "index.html") (Join-Path $dest "index.html") -Force
New-Item -ItemType Directory -Force -Path (Join-Path $dest "assets") | Out-Null
Copy-Item (Join-Path $buildDir "assets\*") (Join-Path $dest "assets") -Force

$newNames = (Get-ChildItem (Join-Path $buildDir "assets") -File).Name
Get-ChildItem (Join-Path $dest "assets") -File | Where-Object { $_.Name -like "index-*" -and $_.Name -notin $newNames } | Remove-Item -Force

$htmlPath = Join-Path $dest "index.html"
$html = Get-Content $htmlPath -Raw -Encoding UTF8
if ($html -notmatch "kage-theme-restore\.css") {
    $html = $html -replace "</head>", "  <link rel=`"stylesheet`" href=`"./kage-theme-restore.css`" />`r`n  </head>"
    [System.IO.File]::WriteAllText($htmlPath, $html, (New-Object System.Text.UTF8Encoding($false)))
    Write-Output "已注入 kage-theme-restore.css"
} else {
    Write-Output "主题还原 CSS 已存在"
}

Write-Output "已同步到 $dest"
Get-ChildItem $dest -Recurse -File | ForEach-Object {
    Write-Output ("  {0}  {1:N1} KB" -f $_.FullName.Replace($dest + "\", ""), ($_.Length / 1KB))
}
