#!/bin/sh
# Runs the bot as the image does (inside a TMUX session called "helpbot") and opens its web console, to test it from the development container (only for development)

# Uses the password of .devcontainer/.env, or a default one, as the port is only forwarded to this computer
export WEB_CONSOLE_PASSWORD="${WEB_CONSOLE_PASSWORD:-helpbot}"
export LANG=C.UTF-8

# Does not start a second bot if the session already exists
if tmux has-session -t helpbot 2>/dev/null; then
    echo "The bot is already running in the \"helpbot\" TMUX session. Close it with: tmux kill-session -t helpbot"
    exit 1
fi

# Starts the bot in the session, keeping it open after the bot exits, so its last messages can be read
tmux start-server \; set-option -g remain-on-exit on \; new-session -d -s helpbot -x 200 -y 50 "node index.js"

# Closes the session (and so the bot) when the web console is stopped
trap 'tmux kill-session -t helpbot 2>/dev/null' EXIT INT TERM

echo "Open http://localhost:${WEB_CONSOLE_PORT:-7681} with the username \"${WEB_CONSOLE_USERNAME:-admin}\" and the password of .devcontainer/.env (\"helpbot\" if it is empty). Press Ctrl+C to stop the bot and the web console."
sh docker/web-console.sh
