#!/bin/sh
# Run before every push: lists the app's files in sw.js and names the cache after their contents, so devices notice the new version.
cd "$(dirname "$0")" || exit 1
F=$(find index.html manifest.webmanifest css js fonts sound icons vendor -type f ! -name '*.txt' ! -path 'vendor/ocr/*' | LC_ALL=C sort)
H=$(cat $F | sha256sum | cut -c1-10)
L=$(printf "'%s', " $F)
sed -i "1,/^const FILES/{s|^const NAME = .*|const NAME = 'carrel-$H';|;s|^const FILES = .*|const FILES = ['./', ${L%, }];|}" sw.js
O=$(cat $(find vendor/ocr -type f ! -name '*.txt' | LC_ALL=C sort) | sha256sum | cut -c1-10)
sed -i "s|OCR = '[^']*'|OCR = 'ocr-$O'|" sw.js
echo "carrel-$H"
