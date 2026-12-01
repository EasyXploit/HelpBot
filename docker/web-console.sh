#!/bin/sh
# Opens the web console, which shows the TMUX session where the bot runs in a web browser, protected by a username and a password (used by the image and by the development container)

WEB_CONSOLE_PORT="${WEB_CONSOLE_PORT:-7681}"
echo "Web console enabled on port $WEB_CONSOLE_PORT"

# Allows typing in the console (ttyd is read-only otherwise), rejects connections from other websites, and keeps the title and the tab open without warnings
exec ttyd --writable --check-origin --port "$WEB_CONSOLE_PORT" --credential "${WEB_CONSOLE_USERNAME:-admin}:$WEB_CONSOLE_PASSWORD" \
    --client-option titleFixed=HelpBot --client-option disableLeaveAlert=true \
    tmux -u attach -t helpbot
