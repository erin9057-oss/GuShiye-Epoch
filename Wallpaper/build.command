#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
xcodebuild -project Phosphene.xcodeproj -target PhospheneExtension -configuration Release \
  -skipPackageUpdates CODE_SIGNING_ALLOWED=NO DEVELOPMENT_TEAM="" \
  SYMROOT="$PWD/build" OBJROOT="$PWD/build/obj" DEBUG_INFORMATION_FORMAT=dwarf \
  OTHER_SWIFT_FLAGS="-file-prefix-map \"$PWD\"=." ARCHS=arm64 ONLY_ACTIVE_ARCH=NO build
