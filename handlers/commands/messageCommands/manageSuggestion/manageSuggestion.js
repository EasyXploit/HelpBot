// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the message on which the command was used
        const message = interaction.options._hoistedOptions[0].message;

        // Stores what the member can do with the suggestions
        const { canResolve, canModerate } = await client.functions.suggestions.checkPermissions(interaction.member);

        // If the member can not resolve nor moderate the suggestions, warns about it
        if (!canResolve && !canModerate) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.notAuthorized}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral });

        // Looks for the suggestion of the message
        const suggestion = (await client.functions.db.getData('suggestion', null, { 'message.messageId': message.id }) || [])[0];

        // If it is not the message of a suggestion, warns about it
        if (!suggestion || suggestion.status === 'removed') return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.notSuggestion}.`, locale.statusTitles.unavailable) ], flags: discord.MessageFlags.Ephemeral });

        // Responds privately with the panel to manage it
        await interaction.reply(await client.functions.suggestions.renderPanel(suggestion, interaction.member));

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('ManageMessages'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.Message
    }
};
