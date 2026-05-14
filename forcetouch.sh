#!/bin/bash
echo "=== forcetouch $(date) ===" >> /home/onboardi/extract.log
touch /home/onboardi/kdn-app/app.js
echo "app.js mtime: $(stat -c %y /home/onboardi/kdn-app/app.js)" >> /home/onboardi/extract.log
mkdir -p /home/onboardi/kdn-app/tmp
touch /home/onboardi/kdn-app/tmp/restart.txt
echo "restart.txt mtime: $(stat -c %y /home/onboardi/kdn-app/tmp/restart.txt)" >> /home/onboardi/extract.log
echo "=== done ===" >> /home/onboardi/extract.log
