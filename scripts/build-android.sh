#!/usr/bin/env bash
# Builds the Airfly Android app (release/Airfly-android.apk) without Gradle.
#
# Needs a JDK and the Android SDK tools. On Ubuntu/Debian:
#   sudo apt-get install default-jdk android-sdk-platform-23 aapt apksigner zipalign dalvik-exchange
#
# Signing: set AIRFLY_KEYSTORE, AIRFLY_KEYSTORE_PASS and AIRFLY_KEY_ALIAS to use your
# own key. Otherwise a key is created in ~/.airfly/ on first use. Keep using the
# same key, or phones cannot update the app without uninstalling it first.
set -euo pipefail
cd "$(dirname "$0")/.."

SDK="${ANDROID_SDK:-/usr/lib/android-sdk}"
ANDROID_JAR="$SDK/platforms/android-23/android.jar"
BUILD_TOOLS="$(ls -d "$SDK"/build-tools/* | sort -V | tail -n 1)"
DX="$BUILD_TOOLS/dx"
OUT=build/android

KEYSTORE="${AIRFLY_KEYSTORE:-$HOME/.airfly/airfly-android.keystore}"
KEY_ALIAS="${AIRFLY_KEY_ALIAS:-airfly}"
KEY_PASS="${AIRFLY_KEYSTORE_PASS:-airfly-android}"

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" release

echo "1/5 Compiling resources"
aapt package -f -m -J "$OUT/gen" -M android/AndroidManifest.xml -S android/res \
  -I "$ANDROID_JAR" -F "$OUT/unsigned.apk"

echo "2/5 Compiling Java"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" -d "$OUT/classes" \
  $(find android/src "$OUT/gen" -name '*.java')

echo "3/5 Converting to Android bytecode"
"$DX" --dex --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && aapt add unsigned.apk classes.dex > /dev/null)

echo "4/5 Aligning"
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"

echo "5/5 Signing"
if [ ! -f "$KEYSTORE" ]; then
  mkdir -p "$(dirname "$KEYSTORE")"
  keytool -genkeypair -keystore "$KEYSTORE" -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass "$KEY_PASS" -keypass "$KEY_PASS" -dname "CN=Airfly" > /dev/null 2>&1
  echo "   Created signing key $KEYSTORE"
fi
apksigner sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass "pass:$KEY_PASS" \
  --key-pass "pass:$KEY_PASS" --out release/Airfly-android.apk "$OUT/aligned.apk"
apksigner verify release/Airfly-android.apk
rm -f release/Airfly-android.apk.idsig
echo "Done: release/Airfly-android.apk"
