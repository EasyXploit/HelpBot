// Exports the event management function
export default async (interaction, locale) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (interaction.guild && interaction.guild.id !== client.baseGuild.id) return;

        // If the interaction is a command
        if (interaction.isCommand() || interaction.isContextMenuCommand()) {

            // Variable to store the type of command
            let commandType;

            // Depending on the type of interaction, the appropriate type will be stored
            if (interaction.isMessageContextMenuCommand()) commandType = 'messageCommands';
            else if (interaction.isUserContextMenuCommand()) commandType = 'userCommands';
            else commandType = 'chatCommands';

            // Looks for the command by name
            const command = client.commands[commandType].get(interaction.commandName);

            // Aborts if the command could not be found
            if (!command) return;

            // Function to reply that the command can not be used, with the translation of the reason
            const replyDisabled = async reason => interaction.reply({embeds: [ await client.functions.utils.statusEmbed('information', `${await client.functions.utils.parseLocale(reason, { commandName: interaction.commandName, moduleName: client.locale.lib.menus.configure.choices[command.userConfig.module] })}.`, locale.statusTitles.unavailable) ], flags: discord.MessageFlags.Ephemeral});

            // Aborts if the module of the command is disabled
            if (!await client.functions.db.getConfig(`system.modules.${command.userConfig.module}`)) return replyDisabled(locale.disabledModule);

            // Aborts if the command is disabled
            if (!command.userConfig.enabled) return replyDisabled(locale.disabledCommand);

            // Stores the names of the manual moderation commands (the reports and the infractions history are not part of it)
            const manualModerationCommands = ['ban', 'kick', 'timeout', 'untimeout', 'unban', 'warn', 'rmwarn', 'slowmode', 'removeAndWarn', 'lockdown'];

            // Aborts if it is a manual moderation command and the manual moderation is disabled
            if (command.userConfig.module === 'moderation' && manualModerationCommands.includes(command.fileName) && !await client.functions.db.getConfig('moderation.manualModerationEnabled')) return replyDisabled(locale.disabledManualModeration);

            // Aborts if it is the command to modify the experience and the experience system is disabled
            if (commandType === 'chatCommands' && command.fileName === 'xp' && !await client.functions.db.getConfig('leveling.experienceSystemEnabled')) return replyDisabled(locale.disabledExperienceSystem);

            // Checks if the bot has the required channel permissions
            const missingChannelPermissions = await client.functions.utils.missingPermissions(interaction.channel, client.baseGuild.members.me, command.config.neededBotPermissions.channel);

            // Responds with an error if any permission is missing
            if (missingChannelPermissions) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
                .setDescription(`${await client.functions.utils.parseLocale(locale.missingChannelPermissions, { missingPermissions: missingChannelPermissions })}.`)
            ], flags: discord.MessageFlags.Ephemeral});

            // Checks if the bot has the required guild permissions
            const missingGuildPermissions = await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, command.config.neededBotPermissions.guild);

            // Responds with an error if any permission is missing
            if (missingGuildPermissions) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
                .setDescription(`${await client.functions.utils.parseLocale(locale.missingGuildPermissions, { missingPermissions: missingGuildPermissions })}.`)
            ], flags: discord.MessageFlags.Ephemeral});

            // Executes the command
            command.run(interaction, command.userConfig, client.locale.handlers.commands[commandType][command.fileName]);
        };

        // If the interaction was autocompleted
        if (interaction.isAutocomplete()) {

            // Gets the command information
            const command = client.commands.chatCommands.get(interaction.commandName);

            // Aborts if the command could not be found
            if (!command) return;

            // If the focused option is the reason of a moderation command, suggests the predefined reasons and aborts
            if (await client.functions.moderation.suggestReasons(interaction, command)) return;

            // Aborts if the command does not suggest anything else
            if (!command.autocomplete) return;

            // Executes the autocomplete method
            command.autocomplete(interaction, command, client.locale.handlers.commands.chatCommands[command.fileName]);
        };

        // If the interaction was a button or a select menu (both are handled by the files of the "buttons" folder)
        if (interaction.isButton() || interaction.isStringSelectMenu()) {

            // Stores the name of the handler, which is the part of the custom ID before the first ":" (the rest can be used as parameters)
            const handlerName = interaction.customId.split(':')[0];

            // Ignores the buttons without a handler file (for example, the ones managed by collectors)
            if (!/^\w+$/.test(handlerName) || !fs.existsSync(`./handlers/buttons/${handlerName}.js`)) return;

            // Loads the corresponding file to handle the button
            const handlerFile = await import(`../buttons/${handlerName}.js`);

            // Executes the interaction handler
            await handlerFile.default(interaction);
        };

    } catch (error) {

        // Returns an error in the console
        logger.error(error.stack);
    };
};
