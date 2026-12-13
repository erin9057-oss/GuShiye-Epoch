#!/bin/bash
# Build locally with Apple's command line tools; never fetch media.
set -euo pipefail
cd "$(dirname "$0")"
export COPYFILE_DISABLE=1
media="${1:-Media}"
if [[ "$media" == *.app ]]; then media="$media/Contents/Resources"; fi
if [[ ! -f "$media/Orbit/reply.mp4" && $# == 0 ]]; then
  media="$(osascript -e 'POSIX path of (choose file with prompt "请选择已取得的时序应用，从中读取本地影音素材" of type {"com.apple.application-bundle"})')/Contents/Resources"
fi
orbit=(cloud.jpg pair.jpg stars.jpg tundra.jpg life.jpg ice.jpg intro.mp4 reply.mp4)
infinite=(approach.mp4 promise.mp4 return.mp4 piano.m4a snow.m4a night.m4a dawn.m4a tea.m4a together.m4a mountain.m4a opening.m4a approach-cover.jpg palm.jpg portrait.png arrival.jpg towers.jpg snowman.jpg tea.png tea-wide.png door.jpg sun.jpg)
mkdir -p build
stage=$(mktemp -d build/stage.XXXXXX)
trap 'rm -rf "$stage"' EXIT
app="$stage/时序.app"
res="$app/Contents/Resources"
mkdir -p "$res"/{Orbit,Infinite} "$app/Contents/MacOS"
for file in "${orbit[@]}"; do cp -X "$media/Orbit/$file" "$res/Orbit/"; done
for file in "${infinite[@]}"; do cp -X "$media/Infinite/$file" "$res/Infinite/"; done
cp -X UI/{index.html,settings.js,settings.css,slots.js,Epoch.icns} "$res/"
cp -X UI/Orbit/{index.html,scene.js} "$res/Orbit/"
cp -X UI/Infinite/{index.html,glass.css,glass.js,chronograph.css,chronograph.js,trace.svg} "$res/Infinite/"
cp -X Info.plist "$app/Contents/"
for arch in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O -target "$arch-apple-macosx13.0" -file-prefix-map "$PWD"=. Epoch.swift -o "$stage/$arch"
done
xcrun lipo -create "$stage/arm64" "$stage/x86_64" -output "$app/Contents/MacOS/Epoch"
strip -x "$app/Contents/MacOS/Epoch"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
if [[ -e build/时序.app ]]; then mv build/时序.app "build/时序-$(date +%Y%m%d-%H%M%S).app"; fi
mv "$app" build/
echo "已生成 build/时序.app，建议移至应用程序后再开启登录播放。"
if [[ $# == 0 ]]; then open -R "$PWD/build/时序.app"; fi
