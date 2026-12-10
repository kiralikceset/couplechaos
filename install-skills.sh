#!/usr/bin/env bash
# Reinstalls every agent skill Couple Chaos uses into ~/.claude/skills (and agents into ~/.claude/agents).
# Run: bash install-skills.sh            (everything)
#      bash install-skills.sh content    (only content/social/design: packages 8, 9, 10)
set -euo pipefail
SK=~/.claude/skills; AG=~/.claude/agents; TMP=$(mktemp -d); mkdir -p "$SK" "$AG"
clone() { git clone -q --depth 1 "https://github.com/$1.git" "$TMP/$(echo "$1" | tr / _)"; }
put() { local src=$1 name=$2; [ -e "$SK/$name" ] || cp -r "$src" "$SK/$name"; }

MODE=${1:-all}
if [ "$MODE" = all ]; then
# 1. App Store Connect CLI skills (rorkai)
clone rorkai/app-store-connect-cli-skills
for d in "$TMP"/rorkai_app-store-connect-cli-skills/skills/*/; do put "$d" "$(basename "$d")"; done
# 2-7. Mobile platform skills: Android (Google), Expo, Flutter, SwiftUI Pro, React Native (Callstack), Software Mansion
for r in android/skills expo/skills flutter/agent-plugins twostraws/SwiftUI-Agent-Skill callstackincubator/agent-skills software-mansion-labs/skills; do
  clone "$r"; d="$TMP/$(echo "$r" | tr / _)"; pre=${r%%/*}
  find "$d" -name SKILL.md -not -path '*/.git/*' | while read -r f; do
    name=$(grep -m1 '^name:' "$f" | sed 's/name: *//; s/["'"'"']//g' | tr -cd 'a-zA-Z0-9-_'); [ -z "$name" ] && name=$(basename "$(dirname "$f")")
    put "$(dirname "$f")" "$pre-$name"
  done
done
fi
# 8. Design + marketing skills, edited (hsynozdamar-byte) + 6 agents
clone hsynozdamar-byte/claude-skills-edited
for d in "$TMP"/hsynozdamar-byte_claude-skills-edited/skills/*/; do put "$d" "$(basename "$d")"; done
for a in "$TMP"/hsynozdamar-byte_claude-skills-edited/agents/*.md; do [ "$(basename "$a")" = SOURCE.md ] || cp -n "$a" "$AG/"; done
# 9. Social media research (ScrapeCreators, needs SCRAPECREATORS_API_KEY)
clone ScrapeCreators/social-media-research-skills
for d in "$TMP"/ScrapeCreators_social-media-research-skills/skills/*/; do put "$d" "$(basename "$d")"; done
# 10. Animation styles (Remotion); run `npm install` inside it before rendering
[ -e "$SK/animation-styles" ] || git clone -q --depth 1 https://github.com/deenukhan/animation-styles.git "$SK/animation-styles"
rm -rf "$TMP"; echo "skills: $(ls "$SK" | wc -l), agents: $(ls "$AG" | wc -l)"

# HyperFrames (HeyGen) — HTML → MP4 video framework + agent skills
if [ ! -d /home/claude/heygen-com/hyperframes ]; then GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 https://github.com/heygen-com/hyperframes /home/claude/heygen-com/hyperframes; fi
for s in hyperframes hyperframes-cli hyperframes-registry media-use style-sampling reverse-any-video remotion-to-hyperframes; do rm -rf ~/.claude/skills/$s; cp -r /home/claude/heygen-com/hyperframes/skills/$s ~/.claude/skills/; done
mkdir -p /home/claude/work/hf && (cd /home/claude/work/hf && npm i hyperframes --silent)
# Chrome download is blocked here: render with the Playwright Chromium
echo 'export HYPERFRAMES_BROWSER_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome | head -1)' >> ~/.bashrc

# Appllama skills (app screen research; MCP connects separately as a claude.ai custom connector: https://mcp.appllama.io/mcp)
[ -d /home/claude/appllama/appllama-skills ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 https://github.com/appllama/appllama-skills /home/claude/appllama/appllama-skills
for s in appllama-app-design-skill appllama-usage; do rm -rf ~/.claude/skills/$s; cp -r /home/claude/appllama/appllama-skills/skills/$s ~/.claude/skills/; done
git clone --depth 1 https://github.com/dickwu/apple-design-skill ~/.claude/skills/apple-design-hig && sed -i "0,/^name: apple-design$/s//name: apple-hig-review/" ~/.claude/skills/apple-design-hig/SKILL.md
git clone --depth 1 https://github.com/scrolltide/ai-studio-skill /tmp/st && cp -r /tmp/st/skills/scrolltide-ai-studio ~/.claude/skills/
