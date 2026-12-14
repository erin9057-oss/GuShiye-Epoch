#!/bin/bash
# Build locally. Only copy known media files, never code, from a source app.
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
# On Apple silicon, a full build embeds the optional macOS 27 wallpaper provider.
videos="$media/videos"
if [[ "$media" == */Contents/Resources ]]; then
  videos="$media/../Extensions/EpochWallpaper.appex/Contents/Resources/videos"
fi
if [[ -d "$videos" && "${EPOCH_STANDARD_ONLY:-0}" != 1 ]]; then
  if [[ -z "${EPOCH_WALLPAPER_BUILD:-}" ]]; then
    bash Wallpaper/build.command
    EPOCH_WALLPAPER_BUILD=Wallpaper/build/Release/EpochWallpaper.appex
  fi
  extension="$app/Contents/Extensions/EpochWallpaper.appex"
  mkdir -p "$app/Contents/Extensions"
  cp -RX "$EPOCH_WALLPAPER_BUILD" "$extension"
  strip -x "$extension/Contents/MacOS/EpochWallpaper"
  assets="$extension/Contents/Resources"
  cp -X Wallpaper/LICENSE "$assets/Phosphene-LICENSE.txt"
  chapter() {
    local name=$1 id=$2 title=$3 source="$videos/$1"
    if [[ ! -d "$source" ]]; then source="$videos/$id"; fi
    mkdir -p "$assets/videos/$id"
    cp -X "$source"/{"时序-$title.mp4",loop.mp4,thumbnail.jpg} "$assets/videos/$id/"
    cp -X "$media/$name"/{Prelude.wav,Echo.wav,mark.jpg} "$res/$name/"
  }
  chapter Orbit DA8884BD-A3BA-4574-889D-9AAB7955FB04 星球意识
  chapter Infinite A8A8AC77-DAA1-42B8-8B98-E6F2C70FEAE9 银非集团
  mkdir -p "$res/Orbit/Hands"
  for frame in {0..30}; do cp -X "$media/Orbit/Hands/$frame.jpg" "$res/Orbit/Hands/"; done
  codesign --force --sign - --options runtime --timestamp=none --entitlements Wallpaper/sandbox.plist "$extension"
fi
cp Epoch.swift "$stage/main.swift"
for arch in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O -target "$arch-apple-macosx13.0" -file-prefix-map "$PWD"=. "$stage/main.swift" Drift.swift LockScreen.swift -o "$stage/$arch"
done
xcrun lipo -create "$stage/arm64" "$stage/x86_64" -output "$app/Contents/MacOS/Epoch"
strip -x "$app/Contents/MacOS/Epoch"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --deep --strict "$app"
if [[ -e build/时序.app ]]; then mv build/时序.app "build/时序-$(date +%Y%m%d-%H%M%S).app"; fi
mv "$app" build/
echo "已生成 build/时序.app，建议移至应用程序后再开启登录播放。"
if [[ $# == 0 ]]; then open -R "$PWD/build/时序.app"; fi
