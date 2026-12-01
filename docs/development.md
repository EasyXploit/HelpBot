# Development

The repository includes a development container for [Visual Studio Code](https://code.visualstudio.com), so the bot can be run and debugged inside Docker, with its own MongoDB database, on any computer.

## Requirements
- [Docker Desktop](https://www.docker.com/products/docker-desktop) (or Docker Engine on Linux), running.
- Visual Studio Code with the [Dev Containers](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers) extension.
- A Discord bot for development, different from the production one. If both use the same token, they are connected at the same time and both respond.

## Set up a computer
This is done once on each computer:
1. **Copy `.devcontainer/.env.example` as `.devcontainer/.env`** and fill it in if you want: all its settings are optional. If you leave the token of the development bot empty, the bot asks for it in its console the first time it runs on that computer. This file is not uploaded to Git.
2. **Open the repository folder** in Visual Studio Code and choose **Reopen in Container** when it is offered (or run **Dev Containers: Reopen in Container** from the command palette).

The first time takes a little longer, as Docker downloads the images and installs the dependencies.

## Run the bot
From the **Run and Debug** view, start one of these configurations:
- **Development**: restarts the bot when a file is saved.
- **Production**: runs the bot as in production.

The bot console, with its menus, opens in the integrated terminal.

## Test the web console
The [web console](console.md#open-the-console-from-a-web-browser) needs the bot to run inside a TMUX session, as it does in the image, so it can not be used with the configurations of **Run and Debug**. To test it, run this command in a terminal of the container:

```
npm run webConsole
```

It starts the bot inside a TMUX session called `helpbot`, as the image does, and opens the web console. Visual Studio Code forwards its port to your computer, so open `http://localhost:7681` in a browser and enter the username `admin` and the password `helpbot` (or the ones set in `.devcontainer/.env`, along with the port). Press `Ctrl+C` in the terminal to stop the bot and the web console.

In this mode, the bot does not restart when a file is saved, and it can not be debugged. If the container was created before the web console existed, rebuild it (**Dev Containers: Rebuild Container**) so TMUX and ttyd are installed.

## Development configuration
Inside the container, the bot uses its own local configuration file, `.devcontainer/data/config.json`, instead of the `config.json` of the repository, so testing does not change it. It is created as a copy of `config.json` the first time, and it is not uploaded to Git.

## Development database
The bot takes care of the database of the container: on the first start, it stores in `.devcontainer/data/config.json` the name and user `helpbot` and a random password, and the database creates its user with them. To choose them yourself, or to use a MongoDB of your own, fill them in `.devcontainer/.env` (or in that file) before the first start. The ones of `.devcontainer/.env` take precedence.

The database is kept in a Docker volume, separated from any other database, so it survives when the container is rebuilt. To start from scratch, stop the container and remove the volume whose name ends in `_database` from Docker Desktop, along with `.devcontainer/data/config.json` (as the database only creates its user on its first start).
