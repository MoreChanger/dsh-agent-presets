# 一键安装全部 DSH Agent 预设 (Windows)
# 用法: powershell -ExecutionPolicy Bypass -File install.ps1
$ErrorActionPreference = 'Stop'

$repo = 'https://github.com/MoreChanger/dsh-agent-presets.git'
$src  = Join-Path $env:TEMP 'dsh-agent-presets'
$dest = Join-Path $env:USERPROFILE '.dsh\.agent-presets'

# 1. 获取预设:已有本地副本则更新,否则克隆
if (Test-Path (Join-Path $src '.git')) {
    Write-Host "更新本地副本..."
    git -C $src pull --ff-only
} else {
    if (Test-Path $src) { Remove-Item $src -Recurse -Force }
    Write-Host "克隆仓库..."
    git clone --depth 1 $repo $src
}

# 2. 复制全部预设目录
Write-Host "安装预设到 $dest ..."
New-Item -ItemType Directory -Path $dest -Force | Out-Null
Get-ChildItem $src -Directory | Copy-Item -Destination $dest -Recurse -Force

# 3. 汇报
$count = (Get-ChildItem $dest -Directory).Count
Write-Host ""
Write-Host "✔ 已安装 $count 个预设到 $dest"
Write-Host "新建会话时在 Agent preset 选择器中即可看到(无需重启)"
