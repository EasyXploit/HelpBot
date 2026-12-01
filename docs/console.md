# Console and configuration

HelpBot is configured from an interactive menu in its console. When it runs in Docker, that console is inside a TMUX session called `helpbot`, within the `HelpBot` container.

## Open the console
The image includes the `console` command, which opens it. Use one of these ways:
- **From a terminal:** `docker exec -it HelpBot console`
- **From a graphical Docker manager:** run the `console` command in the `HelpBot` container. Most managers have an option to run a command in a container (for example, **Terminal > Create > Run command**), or you can open a terminal in it and type `console`.

To leave the console without stopping the bot, press `Ctrl+B`, release both keys, and then press `D`. Closing the terminal window does not stop the bot either.

> In versions before 9.0.0-beta.2, which do not include the `console` command, open a terminal in the container and type `TERM=xterm tmux -u attach -t helpbot`.

## Open the console from a web browser
The image can also show the console in a web browser. It is useful when you can not open a terminal in the container, or when the terminal of your Docker manager does not show the emojis of the menus correctly. It is disabled by default.

To enable it, set a password in the `.env` file and run `docker compose up -d` again:

| Setting | What to put |
|---|---|
| `WEB_CONSOLE_PASSWORD` | The password to open it. Leave it empty to keep the web console disabled. |
| `WEB_CONSOLE_USERNAME` | The username to open it (`admin` by default). It can not contain `:`. |
| `WEB_CONSOLE_PORT` | The port where it listens (`7681` by default). |

Then open `http://<address of the server>:<port>` in a browser (for example, `http://192.168.1.10:7681`) and enter the username and password. Closing the tab does not stop the bot.

With [only the bot image](getting-started.md#option-2-only-the-bot-image), add `-e WEB_CONSOLE_PASSWORD=your-password -p 7681:7681` to the `docker run` command.

> ⚠️ The web console uses HTTP, without encryption, so the username and password travel in plain text. Use it only within your local network, and **do not open its port to the Internet**. To use it from outside, connect through a VPN, or put it behind a reverse proxy with HTTPS.

## Use the menus
Move with the arrow keys and press `Enter` to choose an option. The main menu offers these options (their names depend on the bot language):

| Option | What it does |
|---|---|
| ⚙️ **Configure** | Opens the bot settings (see [below](#configure-the-bot)). |
| 📄 **Show logs** | Shows the bot logs. |
| ❓ **View information** | Shows information about the bot, your server and the database. |
| ⚖️ **View license** | Shows the bot license. |
| 🔄 **Restart** | Restarts the bot (the container stops it and starts it again). |

## Configure the bot
From **Configure** you can manage the bot modules, grouped in these sections:
- 🔧 **General configuration**
- ⚖️ **Moderation**
- 💬 **Engagement**
- 👋 **Greetings**
- 📊 **Polls**
- 🛠️ **Utilities**
- 🕒 **Scheduled messages**

In each section (except **General configuration**) you can **enable or disable the module**. The changes are saved in the database, so they are kept when the bot restarts or updates.

## Leave the console
To leave the console **without stopping the bot**, press `Ctrl+B`, release both keys, and then press `D`.

> Avoid pressing `Ctrl+C` inside the console, as it can close the menu or stop the bot.
