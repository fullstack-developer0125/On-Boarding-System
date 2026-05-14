#!/bin/bash
echo "=== forcetouch $(date) ===" >> /home/onboardi/extract.log
touch /home/onboardi/kdn-app/app.js
echo "app.js touched: $(stat -c %y /home/onboardi/kdn-app/app.js 2>&1)" >> /home/onboardi/extract.log
mkdir -p /home/onboardi/kdn-app/tmp
touch /home/onboardi/kdn-app/tmp/restart.txt
echo "=== done ===" >> /home/onboardi/extract.log
