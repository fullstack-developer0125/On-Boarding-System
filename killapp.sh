#!/bin/bash
pkill -9 -f "node.*kdn-app" 2>/dev/null || true
echo "killed $(date)" >> /home/onboardi/restart.log
