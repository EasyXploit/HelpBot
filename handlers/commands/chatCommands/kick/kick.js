// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Looks for the member provided
        const member = await client.functions.utils.fetch('member', interaction.options.get(locale.appData.options.user.name).value);

        // Returns an error if the member has not been found
        if (!member) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.memberNotFound}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // If the member was a bot
        if (member.user.bot) {

            // Stores if the member can kick bots
            const authorized = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true, bypassIds: commandConfig.botsAllowed});

            // If the member is not authorized to do so, returns an error message
            if (!authorized) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.noBots}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});
        };

        // It is checked if the role of the executing member is lower than that of the target member
        if ((interaction.member.id !== interaction.guild.ownerId && interaction.member.roles.highest.position <= member.roles.highest.position) || !member.kickable) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.badHierarchy}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // It is checked if the role of the bot is lower than that of the target member
        if (interaction.guild.members.me.roles.highest.position <= member.roles.highest.position) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.badBotHierarchy}`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the reason
        let reason = interaction.options.get(locale.appData.options.reason.name)?.value ?? null;

        // Capitalizes the reason
        if (reason) reason = `${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;

        // If a reason has not been provided and the member is not the owner
        if (!reason && interaction.member.id !== interaction.guild.ownerId) {

            // Stores if the member can omit the reason
            const authorized = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true, bypassIds: commandConfig.reasonNotNeeded});

            // If the member is not authorized, returns an error message
            if (!authorized) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.noReason}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});
        };

        // Generates a description for the notification embed
        const notificationEmbedDescription = reason ? await client.functions.utils.parseLocale(locale.notificationEmbed.withReason, { memberTag: member.user.tag, reason: reason }) : await client.functions.utils.parseLocale(locale.notificationEmbed.withoutReason, { memberTag: member.user.tag });

        // Notifies the action in the invocation channel
        await interaction.reply({embeds: [ await client.functions.utils.statusEmbed('warning', `${notificationEmbedDescription}`, locale.statusTitles.done) ]});

        // Kicks the member, notifying it
        await client.functions.moderation.kickMember(member, { moderator: interaction.user, reason: reason });

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: ['KickMembers'],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('KickMembers'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'user',
                type: discord.ApplicationCommandOptionType.User,
                required: true
            },
            {
                optionName: 'reason',
                type: discord.ApplicationCommandOptionType.String,
                required: false,
                autocomplete: true
            }
        ]
    }
};
