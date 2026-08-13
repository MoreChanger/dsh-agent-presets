#!/usr/bin/env bash
# 一键安装全部 DSH Agent 预设 (Linux/macOS)
# 用法: bash install.sh
set -euo pipefail

repo='https://github.com/MoreChanger/dsh-agent-presets.git'
src="${TMPDIR:-/tmp}/dsh-agent-presets"
dest="${HOME}/.dsh/.agent-presets"

# 1. 获取预设:已有本地副本则更新,否则克隆
if [ -d "$src/.git" ]; then
  echo "更新本地副本..."
  git -C "$src" pull --ff-only
else
  rm -rf "$src"
  echo "克隆仓库..."
  git clone --depth 1 "$repo" "$src"
fi

# 2. 复制全部预设目录
echo "安装预设到 $dest ..."
mkdir -p "$dest"
find "$src" -maxdepth 1 -mindepth 1 -type d -exec cp -r {} "$dest/" \;

# 3. 汇报
count=$(find "$dest" -maxdepth 1 -mindepth 1 -type d | wc -l | tr -d ' ')
echo ""
echo "✔ 已安装 ${count} 个预设到 ${dest}"
echo "新建会话时在 Agent preset 选择器中即可看到(无需重启)"
