set -eu
B=.sdk/android-16
J=.sdk/android-36/android.jar
mkdir -p out/assets/art out/classes
cp art/*.jpg art/*.png art/*.bin out/assets/art/
node_modules/.bin/esbuild game.js --bundle --minify --outfile=out/assets/game.js
cp index.html out/assets/
java com.sun.tools.javac.Main -source 8 -target 8 -classpath "$J" -d out/classes Flight.java
java -cp "$B/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib "$J" --output out out/classes/com/uikstudio/skyline/*.class
"$B/aapt2" compile --dir res -o out/res.zip
"$B/aapt2" link -I "$J" --manifest AndroidManifest.xml -0 bin -A out/assets -o out/base.apk out/res.zip
(cd out && zip -q base.apk classes.dex)
"$B/zipalign" -f 4 out/base.apk out/aligned.apk
if [ ! -e debug.jks ]; then
keytool -genkeypair -keystore debug.jks -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 3650 -dname CN=AndroidDebug
fi
java -jar "$B/lib/apksigner.jar" sign --ks debug.jks --ks-pass pass:android --out Skyline.apk out/aligned.apk
java -jar "$B/lib/apksigner.jar" verify --verbose Skyline.apk
