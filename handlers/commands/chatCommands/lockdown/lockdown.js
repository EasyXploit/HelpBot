// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the chosen subcommand
        const subcommand = interaction.options.getSubcommand();

        // Stores the settings of the anti-raid system
        const config = await client.functions.db.getConfig('moderation.antiRaid');

        // Stores the active incident, if any
        const incident = await client.functions.antiRaid.getActiveIncident();

        // Function to respond with an error, with the title of the subcommand
        const respondError = async (text, title) => interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral});

        // If the server has to be locked down
        if (subcommand === locale.appData.options.start.name) {

            // Returns an error if there is already an active lockdown or wave
            if (incident) return await respondError(incident.kind === 'raid' ? locale.raidActive : locale.alreadyActive, locale.statusTitles.startFailed);

            // Returns an error if there are no measures to apply
            if (!config.pauseInvites && !config.raiseVerification) return await respondError(locale.noMeasures, locale.statusTitles.startFailed);

            // Stores the duration provided, in minutes
            const minutes = interaction.options.getInteger(locale.appData.options.start.options.duration.name);

            // Stores the reason provided
            let reason = interaction.options.getString(locale.appData.options.start.options.reason.name);

            // Capitalizes the reason, if any
            if (reason) reason = `${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;

            // Acknowledges the command, as applying the measures can take a moment
            await interaction.deferReply();

            // Starts the lockdown
            const lockdown = await client.functions.antiRaid.startIncident('lockdown', { moderator: interaction.user, reason: reason, duration: minutes ? minutes * 60000 : config.lockdownDuration });

            // Notifies it, with its measures and when it ends
            return await interaction.editReply({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                .setTitle(`🔒 ${locale.startedEmbed.title}`)
                .setDescription(await client.functions.utils.parseLocale(locale.startedEmbed.description, { time: `<t:${Math.round(lockdown.endsTimestamp / 1000)}:R>` }))
                .addFields({ name: locale.startedEmbed.measures, value: await client.functions.antiRaid.describeMeasures(lockdown), inline: false })
            ]});
        };

        // If the lockdown (or the wave) has to end, returns an error if there is none
        if (!incident) return await respondError(locale.noneActive, locale.statusTitles.endFailed);

        // Acknowledges the command, as undoing the measures can take a moment
        await interaction.deferReply();

        // Ends the lockdown or the wave
        await client.functions.antiRaid.endIncident(incident, { moderator: interaction.user });

        // Notifies that it has ended
        await interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${incident.kind === 'raid' ? locale.raidEnded : locale.ended}.`, locale.statusTitles.ended) ]});

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: ['ManageGuild'],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('BanMembers'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'start',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    {
                        optionName: 'duration',
                        type: discord.ApplicationCommandOptionType.Integer,
                        required: false,
                        minValue: 1,
                        maxValue: 10080
                    },
                    {
                        optionName: 'reason',
                        type: discord.ApplicationCommandOptionType.String,
                        required: false,
                        autocomplete: true
                    }
                ]
            },
            {
                optionName: 'end',
                type: discord.ApplicationCommandOptionType.Subcommand
            }
        ]
    }
};
