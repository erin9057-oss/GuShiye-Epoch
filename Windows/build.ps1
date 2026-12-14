param([string]$Media = (Join-Path $PSScriptRoot '..\Media'), [string]$WebViewPackage)
$ErrorActionPreference = 'Stop'
$Media = (Resolve-Path -LiteralPath $Media).Path
$root = Split-Path $PSScriptRoot
$build = Join-Path $root 'build'
$out = Join-Path $build 'Epoch'
if (Test-Path $out) { throw "Move the previous build out of $out first." }
New-Item -ItemType Directory -Path "$out\UI" -Force | Out-Null
$zip = Join-Path $build 'WebView2-1.0.3537.50.zip'
if ($WebViewPackage) {
    $zip = (Resolve-Path $WebViewPackage).Path
} elseif (!(Test-Path $zip)) {
    Invoke-WebRequest -UseBasicParsing 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg' -OutFile $zip
}
$sdk = Join-Path $build 'WebView2'
Expand-Archive -LiteralPath $zip -DestinationPath $sdk -Force
Copy-Item "$sdk\lib\net462\Microsoft.Web.WebView2.Core.dll","$sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll","$sdk\runtimes\win-x64\native\WebView2Loader.dll" $out
Copy-Item "$sdk\LICENSE.txt","$sdk\NOTICE.txt","$root\LICENSE" $out
$assets = @{
    Orbit = 'intro.mp4 reply.mp4 cloud.jpg pair.jpg stars.jpg tundra.jpg life.jpg ice.jpg'
    Infinite = 'approach.mp4 promise.mp4 return.mp4 opening.m4a together.m4a mountain.m4a piano.m4a dawn.m4a tea.m4a snow.m4a night.m4a approach-cover.jpg palm.jpg portrait.png arrival.jpg towers.jpg snowman.jpg tea.png tea-wide.png door.jpg sun.jpg'
}
foreach ($theme in $assets.Keys) {
    New-Item -Type Directory -Path "$out\UI\$theme" | Out-Null
    foreach ($name in $assets[$theme].Split(' ')) {
        Copy-Item -LiteralPath "$Media\$theme\$name" "$out\UI\$theme"
    }
}
# Keep the macOS interface and both films in one place.
$utf8 = New-Object System.Text.UTF8Encoding($false)
$ui = 'index.html settings.css settings.js slots.js Infinite\chronograph.css Infinite\chronograph.js Infinite\glass.css Infinite\glass.js Infinite\index.html Infinite\trace.svg Orbit\index.html Orbit\scene.js'
foreach ($file in $ui.Split(' ')) {
    $text = [IO.File]::ReadAllText("$root\UI\$file")
    $text = $text.Replace('这台 Mac','这台电脑').Replace('macOS','Windows').Replace("'Songti SC'","'SimSun'").Replace("'PingFang SC'","'Microsoft YaHei UI'")
    $text = $text.Replace("'Finder','Dock','SystemUIServer','ControlCenter','NotificationCenter','WindowManager'","'explorer','dwm','ShellExperienceHost','SearchHost','StartMenuExperienceHost','TextInputHost'")
    [IO.File]::WriteAllText("$out\UI\$file",$text,$utf8)
}
Push-Location $out
try {
    & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /out:Epoch.exe "/win32icon:$PSScriptRoot\Epoch.ico" /r:Microsoft.Web.WebView2.Core.dll /r:Microsoft.Web.WebView2.WinForms.dll /r:System.Web.Extensions.dll "$PSScriptRoot\Epoch.cs"
    if ($LASTEXITCODE) { throw 'Build failed' }
} finally { Pop-Location }
Write-Output "$out\Epoch.exe"
