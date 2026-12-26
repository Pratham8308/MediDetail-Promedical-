#!/bin/bash
set -e

echo "=== 1. Building React Web App ==="
# Clean stale APK copies from public/ before vite build copies public -> dist, then publish fresh APK after
rm -f public/*.idsig dist/*.idsig public/medidetail-pro-v*.apk dist/medidetail-pro-v*.apk
npm run build

echo "=== 2. Syncing dist/ into android-build/assets ==="
rm -rf android-build/assets
mkdir -p android-build/assets
cp -r dist/* android-build/assets/
# Ensure apk files are not nested inside assets
rm -f android-build/assets/*.apk android-build/assets/*.idsig

echo "=== 3. Packaging, Zipaligning & Signing APK ==="
mkdir -p android-build/bin
rm -f android-build/bin/medidetail-unaligned.apk android-build/bin/medidetail-aligned.apk android-build/bin/medidetail-pro.apk android-build/bin/medidetail-pro.apk.idsig

if command -v aapt >/dev/null 2>&1 && command -v zipalign >/dev/null 2>&1 && command -v apksigner >/dev/null 2>&1; then
  echo "Using system Android SDK tools (aapt + zipalign + apksigner)..."
  if [ ! -f android-build/bin/classes.dex ] && [ -f android-build/base/classes.dex ]; then
    cp android-build/base/classes.dex android-build/bin/classes.dex
  fi

  aapt package -f \
    -M android-build/AndroidManifest.xml \
    -S android-build/res \
    -A android-build/assets \
    -I /usr/lib/android-sdk/platforms/android-23/android.jar \
    -F android-build/bin/medidetail-unaligned.apk

  cd android-build/bin
  aapt add medidetail-unaligned.apk classes.dex
  cd ../..

  zipalign -v -p 4 android-build/bin/medidetail-unaligned.apk android-build/bin/medidetail-aligned.apk

  apksigner sign \
    --ks android-build/release.keystore \
    --ks-pass pass:medidetail2026 \
    --key-pass pass:medidetail2026 \
    --out android-build/bin/medidetail-pro.apk \
    android-build/bin/medidetail-aligned.apk

  apksigner verify -v android-build/bin/medidetail-pro.apk
else
  echo "Using built-in workspace Android APK packager & v1+v2 signer (scripts/apk-tools.py)..."
  python3 scripts/apk-tools.py package \
    --manifest-xml android-build/AndroidManifest.xml \
    --base android-build/base \
    --assets android-build/assets \
    --out android-build/bin/medidetail-aligned.apk

  python3 scripts/apk-tools.py sign \
    --in android-build/bin/medidetail-aligned.apk \
    --keystore android-build/release.keystore \
    --pass medidetail2026 \
    --out android-build/bin/medidetail-pro.apk

  python3 scripts/apk-tools.py verify \
    --keystore android-build/release.keystore \
    --pass medidetail2026 \
    android-build/bin/medidetail-pro.apk
fi

echo "=== 4. Publishing updated APK (version 3.4.0, versionCode 16) ==="
cp android-build/bin/medidetail-pro.apk ./medidetail-pro.apk
cp android-build/bin/medidetail-pro.apk ./app.apk
cp android-build/bin/medidetail-pro.apk ./medidetail.apk
cp android-build/bin/medidetail-pro.apk ./medidetail-pro-tablet.apk

mkdir -p public dist
cp android-build/bin/medidetail-pro.apk public/medidetail-pro.apk
cp android-build/bin/medidetail-pro.apk public/medidetail-pro-v3.4.0.apk
cp android-build/bin/medidetail-pro.apk public/app.apk
cp android-build/bin/medidetail-pro.apk public/medidetail.apk
cp android-build/bin/medidetail-pro.apk public/medidetail-pro-tablet.apk

cp android-build/bin/medidetail-pro.apk dist/medidetail-pro.apk
cp android-build/bin/medidetail-pro.apk dist/medidetail-pro-v3.4.0.apk
cp android-build/bin/medidetail-pro.apk dist/app.apk
cp android-build/bin/medidetail-pro.apk dist/medidetail.apk
cp android-build/bin/medidetail-pro.apk dist/medidetail-pro-tablet.apk

ls -lh ./medidetail-pro.apk public/medidetail-pro.apk public/medidetail-pro-v3.4.0.apk public/app.apk
echo "ALL BUILD STEPS COMPLETED FOR OASIS BIOTECH TABLET APK VERSION 3.4.0 (versionCode 16)!"
