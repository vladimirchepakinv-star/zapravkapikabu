#!/bin/sh
# Сборка архива для загрузки на Пикабу Игры: только то, что нужно игроку
set -e
cd /home/claude/azs
rm -rf /tmp/zbuild && mkdir -p /tmp/zbuild/js /tmp/zbuild/fonts
cp index.html /tmp/zbuild/
cp js/audio.js js/platform.js js/gl.js js/data.js js/models.js js/game.js js/online.js js/main.js /tmp/zbuild/js/
cp fonts/game.woff fonts/OFL.txt /tmp/zbuild/fonts/
cd /tmp/zbuild && rm -f /home/claude/release/zapravka.zip && python3 -c "
import zipfile,os
z=zipfile.ZipFile('/home/claude/release/zapravka.zip','w',zipfile.ZIP_DEFLATED)
for r,d,f in os.walk('.'):
    for n in f: z.write(os.path.join(r,n), os.path.relpath(os.path.join(r,n),'.'))
z.close()"
ls -la /home/claude/release/zapravka.zip
