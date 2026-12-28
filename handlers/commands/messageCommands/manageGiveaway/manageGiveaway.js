// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the message on which the command was used
        const message = interaction.options._hoistedOptions[0].message;

        // If the member can not manage the giveaways, warns about it
        if (!await client.functions.giveaways.checkPermissions(interaction.member)) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.notAuthorized}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral });

        // Looks for the giveaway of the message
        const giveaway = await client.functions.giveaways.getByMessage(message.id);

        // If it is not the message of a giveaway, warns about it
        if (!giveaway) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.notGiveaway}.`, locale.statusTitles.unavailable) ], flags: discord.MessageFlags.Ephemeral });

        // Responds privately with the panel to manage it
        await interaction.reply(await client.functions.giveaways.renderPanel(giveaway));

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
    defaultMemberPermissions: new discord.PermissionsBitField('ManageEvents'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.Message
    }
};
