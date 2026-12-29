set -eu
mkdir -p .sdk
cd .sdk
fetch(){
 if [ ! -f "$1" ]; then curl -fsS --retry 2 "https://dl.google.com/android/repository/$1" -o "$1.part"; mv "$1.part" "$1"; fi
 echo "$2  $1" | sha1sum -c -
 unzip -oq "$1"
}
fetch build-tools_r36_linux.zip b0b6376977657e8ad9b969bacf4093601da2c6fb
fetch platform-36_r02.zip 2c1a80dd4d9f7d0e6dd336ec603d9b5c55a6f576
