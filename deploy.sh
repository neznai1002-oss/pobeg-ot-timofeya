#!/data/data/com.termux/files/usr/bin/bash
# Загрузка игры на GitHub Pages из Termux. Запуск: bash deploy.sh "что изменил"
set -e
REPO="pobeg-ot-timofeya"
GH_USER="neznai1002-oss"
cd "$(dirname "$0")"
command -v git >/dev/null || pkg install -y git
command -v gh  >/dev/null || pkg install -y gh
git config --global user.name  "$GH_USER"
git config --global user.email "neznai1002@gmail.com"
git config --global --add safe.directory "$(pwd)"
gh auth status >/dev/null 2>&1 || gh auth login -h github.com -p https -w
[ -d .git ] || git init -b main
git add -A
git commit -m "${1:-Обновление игры}" || echo "Нет новых изменений"
if git remote get-url origin >/dev/null 2>&1; then
  git push -u origin main
else
  gh repo create "$GH_USER/$REPO" --public --source=. --remote=origin --push
fi
gh api -X POST "repos/$GH_USER/$REPO/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 || true
echo "Готово! Через 1-2 минуты игра будет тут:"
echo "https://$GH_USER.github.io/$REPO/"
