# Console and configuration

HelpBot is configured from an interactive menu in its console. When it runs in Docker, that console is inside a TMUX session called `helpbot`, within the `HelpBot` container.

## Open the console
The image includes the `console` command, which opens it. Use one of these ways:
- **From a terminal:** `docker exec -it HelpBot console`
- **From a graphical Docker manager:** run the `console` command in the `HelpBot` container. Most managers have an option to run a command in a container (for example, **Terminal > Create > Run command**), or you can open a terminal in it and type `console`.

To leave the console without stopping the bot, press `Ctrl+B`, release both keys, and then press `D`. Closing the terminal window does not stop the bot either.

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
**Configure** groups the settings of the bot in sections, one per module. The changes are saved in the database and applied at once, so they are kept when the bot restarts or updates, and most of them do not need a restart.

In each module (all the sections except **General configuration**) you can **enable or disable the module**, and in the ones with commands, **Set commands** lists them to enable or disable each one. The commands marked with ⚙️ also have [options](#options-of-the-commands).

When a setting asks for a text or a number, the current value is written by default: press `Enter` to keep it.

### 🔧 General configuration
| Option | What it does |
|---|---|
| **Language** | The language of the bot. It can not be changed here when the `LOCALE` environment variable is set, as it takes precedence. |
| **Language of the command names** | Shows the names of the commands in a fixed language, regardless of the language of the bot. |
| **Discord token** | Changes the token stored in the database, after checking it with Discord (and asking for confirmation if it belongs to another bot). It is applied when the bot restarts, and it can not be changed here when the `DISCORD_TOKEN` environment variable is set. |
| **Ping threshold** | The response time, in milliseconds, from which the bot warns that it is responding slowly. |
| **Bot managers** | The members and roles that can use all the commands and options of the bot, like the owner of the server. |
| **Records** | The channels where the events of the server are recorded: a default channel, a channel for each record (or none to disable it), and the channels (or whole categories) excluded from the voice moves record. |
| **Presence** | The status and the activity of the bot, and whether it shows the member count. When the activity is a stream, also the URL of the stream (of Twitch or YouTube), without which Discord does not show it as a stream. |
| **Ignored commands** | Commands that the bot leaves untouched in Discord, so another bot can use them. |
| **Color palette** | The colors of the messages of the bot. |
| **Time zone** | The time zone in which the dates of the giveaways are written (like `05/01/2027 20:00`) and their repetitions are scheduled, written like `Europe/Madrid`. If it is empty, the one of the system where the bot runs is used. |

### ⚖️ Moderation
| Option | What it does |
|---|---|
| **Automatic moderation** and **manual moderation** | Enable or disable them separately. The manual moderation only covers the sanction commands, not the reports nor `/infractions`. |
| 🕵️ **Moderator privacy** | Shows a generic name instead of the moderator in the private messages sent to the sanctioned members. The actions of the bot itself still show the bot. |
| 🛡️ **Automatic filters** | The 10 filters of the messages (flood, cross-posting, banned words, invites, capital letters, links, mass emojis, mentions and spoilers, and repeated text). Each one has its status, its action (delete the message, warn, or both), the reason of the warnings, its exceptions (channels, roles and members) and its own settings, like the list of banned words. At the end of the list, whether the filtered messages are attached to the warnings record, and how many messages of each member are remembered to detect the flood and the cross-posting. |
| 📏 **Sanction rules** | Sanctions applied when a member gathers a number of warnings in a period: time out, kick, ban temporarily or ban. When several rules are met, the one with the most warnings is applied. |
| 🚫 **Forbidden names** | Checks if the names of the members contain a forbidden word, without distinguishing capital letters, when they join, when they change their nickname and every 2 minutes. You can choose if only the nickname is checked or also the username, if the members are kicked directly or warned first (and kicked if they do not change their name in time), and if the forbidden nicknames are removed instead of sanctioning the members. The banned words can also be included. |
| 🆕 **New members** | Bans the new members who send invites to the bot by private message, common in spam accounts. It requires the invites filter to be enabled in private messages, and it is disabled by setting to 0 the time during which a member is new. |
| 🌊 **Waves of accounts** | The detection of the waves of accounts (many joins in a short time) and the lockdowns of the server, started with `/lockdown`. A wave is detected when, in a window of time, at least a minimum of accounts join, and also several times more than usual in the last week (optionally, counting only the recently created accounts). During a wave or a lockdown, the invites can be paused and the verification level raised, and the accounts that join during a wave can be isolated or kicked. Everything is undone when the wave calms down or the lockdown ends. In its channel, a message shows the state of each wave or lockdown, and allows banning or kicking at once the accounts that joined (all of them, the ones created shortly before joining, or the ones without avatar) and ending it. This message can mention roles and members when a wave or a lockdown starts. The bot needs the **Manage Server** permission. |
| 📝 **Reasons** | The predefined reasons of the moderation commands. They are suggested when writing the reason of the commands, and offered in a selector in the forms of the reason (of **Warn**, **Remove and warn** and the sanctions of the reports), next to another reason that can be written. It can be set that only the predefined reasons can be used, except for some roles and members. |
| 📢 **Reports** | The reports of members and messages sent by the members: their channel, who handles them, the roles to mention, the sanctions available, the limits, the reply templates and their automatic moderation. |

### 💬 Engagement
| Option | What it does |
|---|---|
| **Experience system** | Enables or disables the experience and the levels. When it stops, it offers to remove the reward roles, and when it starts again, to assign them again. |
| **Experience** | The level rewards (roles assigned when reaching a level, and whether each one is kept when reaching the next ones), how the experience is earned (by writing, in voice channels, or both), the experience per reward and its intervals, the roles and channels (or whole categories) without experience, the level up notifications, whether the experience of the members who leave is kept, and a reset of the experience of all the members. |
| **Statistics** | Whether the sent messages and the voice time are counted, whether they are kept for the members who leave, and a reset of each one. |

### 👋 Greetings
| Option | What it does |
|---|---|
| **Welcome moment** | Whether the new members are welcomed when they join, or when they accept the rules of the server. |
| **Roles for new members and bots** | The roles given to them when they join. |
| **Public and private welcome** | Whether they are sent, the channel (for the public one), the format, the message, and what to do with the welcomes missed while the bot was offline. |

### 📊 Polls and 🛠️ Utilities
These modules only have their status and their commands. When the polls module is disabled, it offers to end the running polls.

### 🕒 Scheduled messages
| Option | What it does |
|---|---|
| 📋 **Scheduled messages** | Creates, edits and deletes the messages sent automatically: their channel, the interval between deliveries, the days of the week, the messages that must be written in the channel since their last delivery, their text, their embed and their link buttons. They can be previewed, and the new ones are created disabled, so they are not sent until they are finished and enabled. |
| 🔄 **Rotation by channel** | Sends the scheduled messages of a channel by turns, without repeating one until the others have been sent, and only when enough messages of members (not bots) have been written since the last one. Useful in channels that can be inactive for a long time. |
| ⏳ **Minimum time between messages of the same channel** | Separates the scheduled messages that would be sent at the same time in the same channel (10 minutes by default). |

In the texts of the scheduled messages, write `\n` for a line break, and `{{guildName}}` or `{{memberCount}}` for the name of the server or its member count.

### 💡 Suggestions
The members make suggestions with `/suggest` or, if enabled, by writing in the suggestions channel (the message is deleted and published as a suggestion by the bot). Before being published, the text goes through the automatic filters of the moderation, if they are enabled. Each suggestion shows its status and a bar with the votes, and the members vote it with its buttons (one vote per member, which can be changed or removed).

The staff manages a suggestion with **Apps > Manage suggestion** (by right-clicking its message), which opens a panel that only they see, with the actions that each member can perform: resolving it (approving it, rejecting it with an optional reason, marking it as implemented or reopening its voting), moderating it (removing it as inappropriate, with a reason, and optionally a warning or a timeout for its author), and seeing its history. A rejected suggestion can have a lot of votes in favor: the staff always has the last word. Only the members and roles configured below can use it, but Discord only shows it by default to the members with the **Manage messages** permission, so for the roles without it, it has to be allowed in the **Integrations** settings of the server.

| Option | What it does |
|---|---|
| #️⃣ **Suggestions channel** | The channel where the suggestions are published. It is needed to enable the module. |
| ✍️ **Writing in the channel creates suggestions** | Turns the messages written in the channel into suggestions. Otherwise, they can only be made with `/suggest`. |
| 🗳️ **Authors can vote their own suggestions** | Disabled by default. |
| 🧵 **Thread to discuss each suggestion** | Opens a thread on each new suggestion, which is closed when the suggestion is resolved. The bot needs the **Create Public Threads** permission. |
| ✅ **Who can resolve the suggestions** | The members and roles that can approve, reject, mark as implemented and reopen the suggestions, besides the owner of the server and the bot managers. |
| 🛡️ **Who can moderate the suggestions** | The members and roles that can remove the suggestions as inappropriate, besides the owner of the server and the bot managers. Both can see the history. |
| 📏 **Limits** | The minimum and maximum length, the time between the suggestions of the same member, the maximum of suggestions in voting of each member, and the minimum time in the server and age of the account to make suggestions. Only the length applies to the owner of the server, the bot managers and the ones who can resolve or moderate the suggestions. |
| 📨 **Notifications to the authors** | The changes of status (approved, rejected, implemented or removed) that are notified to the authors by private message, with the reason. If the moderator privacy is enabled, a generic name is shown instead of the member of the staff. |
| 📝 **Reasons to reject** | The predefined reasons offered when rejecting a suggestion, next to another reason that can be written. |
| 📦 **When a suggestion is resolved** | Whether its message is kept in the channel (by default) or deleted from it, so only the suggestions in voting are left. The old suggestions can still be seen with `/suggestions`, and a deleted suggestion that is reopened is published again. |
| 🚪 **Delete the suggestions in voting of the members who leave** | Also when they are kicked. Disabled by default. |
| 🔨 **When the author is banned** | Whether the suggestions of a banned member are kept, or their suggestions in voting (by default) or all of them are deleted, so the spam published as suggestions is removed with the ban. The votes of the banned members are always removed from the suggestions in voting. |

Deleting the message of a suggestion (by hand or with `/purge`) also deletes the suggestion. Reporting the message of a suggestion with **Report message** reports its author, not the bot.

`/suggestions` is the archive of the suggestions: it lists them with their status, votes and a link to their message (if they still have one), filtered by status or by member, and shows one in full by its ID. Any member can see the suggestions of everybody, except the ones removed as inappropriate and the history of the actions of the staff, which only the ones who can resolve or moderate the suggestions can see.

### 🎉 Giveaways
The staff creates a giveaway with `/giveaway`, which opens a form with the prize, its description, the number of winners and the duration (written like `1d 12h` or `30m`). Then, a panel that only they see allows choosing the channel and the requirements before publishing it:
- **Minimum requirements**: days in the server, days of age of the account, level and days without warnings (only while the moderation module is enabled).
- **Activity required**: messages sent and hours in voice channels in the last days (between 1 and 90). Each one can be required or not (with 0), and only the activity in the channels where the member can earn experience counts (not in the channels that do not generate it, nor for the roles that do not earn it). It is shown as "enough recent activity", with the days, without its amounts, so the members do not send messages or stay in voice channels only to reach them. It is only counted since the bot was updated to this version. The messages and the voice time can only be required while they are counted in **Engagement > Statistics**, and the level while the experience system is enabled, all of them with the engagement module enabled: otherwise, they are not offered, and the ones of the existing giveaways are ignored.
- **Roles and excluded members**: roles of which the members need at least one, and members and roles that can not take part. The excluded members are not shown in the giveaway.
- **How to announce**: whether the winners are announced replying to the giveaway (mentioning them), or only editing it, for the channels dedicated to the giveaways.
- **Server event**: whether the giveaway is shown as an event in progress of the server while it is running, with its description, how to take part and a link to its message (the event is only a notice: the members take part with the button of the giveaway). The bot needs the **Create Events** and **Manage Events** permissions.
- **When to start**: when it is published, now (by default), after some time (like `2h`) or on a date (like `05/01/2027 20:00`, in the time zone of **General configuration > Time zone**). Until then, it is only shown in `/giveaways list`, and it can be published at once or cancelled from its panel.
- **Time to claim**: the hours that the winners have to claim the prize with the **Claim prize** button (in the giveaway or in their private message). If a winner does not claim it in time, or leaves the server before claiming it, it loses the prize: another one is drawn in its place, and the one who lost it can not be drawn again. The members who leave the server are also removed from the running giveaways.
- **Who delivers**: who is notified to deliver the prizes, when a winner claims it (or wins it, if it does not have to be claimed): a channel of the staff, where a notice is sent mentioning some members and roles, and some members who receive it by private message (up to 10 of each). The notice has a **Mark as delivered** button, which can be pressed by who was notified or can manage the giveaways: then the notices are updated, the winner is notified by private message, and it is recorded. If a winner is replaced before receiving the prize, its notices show that it no longer has to be delivered. The notices that could not be sent are warned in the records.
- **Repetition**: whether the giveaway is published again every some days, weeks or months, at the same time of the day, until a number of repetitions or a date (or for ever). It can also prevent the winners from winning the next repetitions for some days, and delete the previous repetition (its message and its announcement) when the next one is published, for the channels dedicated to the giveaways. If any winner of the previous one can still claim the prize, it is deleted when they claim it or their time is over.

The members take part, or leave, with the button of the giveaway, which tells them privately which requirements they do not meet and how far they are from them. The members who are timed out can never take part, and the ones in the blacklist are only told that they can not take part in the giveaways. When the giveaway ends, the winners are drawn at random among the participants who still meet the requirements and are still in the server, shown in the giveaway (and announced replying to it, if it is chosen), and notified by private message. If there are fewer participants than winners, all of them win, and it is warned in the record of the giveaway.

The staff manages a giveaway with **Apps > Manage giveaway** (by right-clicking its message), or with `/giveaways manage`, which suggests the giveaways while their prize or their ID is written. While it is scheduled or running, its prize, its description, its number of winners, its time to claim the prize, the announcement, the minimums, the activity, the roles and the event can be changed (and, while it is scheduled, also its start, its duration and its channel), and it can be cancelled. While it is running, it can also be changed when it ends (with a new duration from that moment) or ended now, and once it has ended, all its winners can be drawn again or one of them replaced. When the minimums, the activity or the roles of a running giveaway are changed, the participants who no longer meet them are removed from it. The changes of a repetition of a recurring giveaway only apply to that repetition. `/giveaways list` lists all the giveaways and the recurring giveaways, filtered by status. The banned members are removed from the running giveaways, and so are the members who are timed out or warned (if the giveaway requires days without warnings), and deleting the message of a running giveaway cancels it. The panel of a repetition also opens the one of its recurring giveaway, to pause it, resume it, stop it, or change the prize and the rest of the settings of the next repetitions, or how often they are repeated and until when (counting the new frequency from the start of the last repetition), which is also opened with `/giveaways manage`, and listed with the **Recurring** status. The giveaways keep running after a restart: the ones that ended while the bot was offline are drawn when it starts, the scheduled ones whose start has passed are published, and the repetitions that were missed are published once. Their scheduling, their start, their end and the claimed prizes are recorded in the records channel, if those records are enabled in **General configuration > Records**.

| Option | What it does |
|---|---|
| 🛡️ **Who can manage the giveaways** | The members and roles that can create and manage the giveaways, besides the owner of the server and the bot managers. Discord only shows the commands of the giveaways by default to the members with the **Manage events** permission, so for the roles without it, they have to be allowed in the **Integrations** settings of the server. |
| 🚫 **Blacklist** | The members and roles that can not take part in any giveaway. When one is added, it is removed from the running giveaways. |
| 📬 **Delivery of the prizes** | Who is notified by default to deliver the prizes (the channel, the members and roles mentioned in it, and the members notified by private message), which can be changed in each giveaway. |
| 📏 **Default values** | The duration, the number of winners, the time to claim the prize, the minimum requirements, the days in which the activity is counted, the days without warnings, the announcement and the event with which the new giveaways start, which can be changed when creating each one. |

### Options of the commands
The owner of the server and the bot managers can always do everything. Most options are lists of the roles and members who can also do something:

| Option | Commands | What it allows |
|---|---|---|
| Use it without giving a reason | `/ban`, `/kick`, `/timeout`, `/untimeout`, `/unban`, `/rmwarn`, `/slowmode` | Sanctioning or removing sanctions without a reason. |
| Use it on bots | `/ban`, `/kick`, `/timeout` | Sanctioning bots. |
| Delete the recent messages | `/ban` | Deleting the recent messages of the banned member. |
| Exceed the maximum duration | `/ban`, `/timeout`, `/slowmode` | Using longer durations than the maximum, which is set for the rest in the same menu. |
| Remove the ones applied by others | `/untimeout`, `/rmwarn` | Removing the sanctions applied by other members. |
| Unban anyone | `/unban` | Unbanning any user, when the options below restrict the bans that can be removed. |
| See the data of other members | `/infractions`, `/userinfo` | Seeing the information of other members. |
| End the polls of others | `/poll` | Ending the polls created by other members. |
| Send the messages anonymously | `/dm` | Sending private messages without showing who sent them. |
| Change the images of the server | `/images` | Uploading and editing the logo, the banner and the backgrounds of the server, and choosing when each one is used. |
| Change the images of the bot | `/images` | Uploading and editing the avatar and the banner of the bot, and choosing when each one is used. |
| Warn without waiting the minimum time | `/warn`, **Warn**, **Remove and warn** | Warning the same member again before the minimum time between warnings, which is set in the same menu. |

`/leaderboard` also has an option to hide the members who are no longer in the server. `/unban` has two options, disabled by default, to restrict the bans that can be removed: one so each member can only unban the users that they banned (from the bot or from Discord), and another one so the automatic bans (the ones made by the bot itself, like the ones of the sanction rules) can only be removed by the ones who can unban anyone. These options only apply to the command, so the members who can ban from Discord can still unban from there.

## Leave the console
To leave the console **without stopping the bot**, press `Ctrl+B`, release both keys, and then press `D`.

> Avoid pressing `Ctrl+C` inside the console, as it can close the menu or stop the bot.
