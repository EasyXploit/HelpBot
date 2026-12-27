// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the translations of the creation of the suggestions
        const createLocale = client.locale.lib.suggestions.createSuggestion;

        // Function to generate a private message
        const generateMessage = async (color, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral });

        // If the suggestions channel is not configured, warns about it
        if (!await client.functions.db.getConfig('suggestions.channelId')) return interaction.reply(await generateMessage('information', createLocale.noChannel, createLocale.statusTitles.failed));

        // Stores the limits of the length
        const limits = await client.functions.db.getConfig('suggestions.limits');

        // Checks if the member can make a suggestion before asking for it (with a text of the minimum length, as it is not known yet)
        const blockedReason = await client.functions.suggestions.checkLimits(interaction.member, 'x'.repeat(limits.minLength));

        // Warns about it if not
        if (blockedReason) return interaction.reply(await generateMessage('error', blockedReason, createLocale.statusTitles.failed));

        // Shows the form to write the suggestion
        await interaction.showModal(new discord.ModalBuilder()
            .setTitle(locale.modal.title)
            .setCustomId(`suggest:${interaction.id}`)
            .addLabelComponents(new discord.LabelBuilder()
                .setLabel(locale.modal.fieldTitle)
                .setTextInputComponent(new discord.TextInputBuilder()
                    .setCustomId('content')
                    .setPlaceholder(locale.modal.fieldPlaceholder)
                    .setStyle(discord.TextInputStyle.Paragraph)
                    .setMinLength(Math.min(limits.minLength, limits.maxLength))
                    .setMaxLength(limits.maxLength)
                    .setRequired(true))));

        // Waits for the form to be submitted (10 minutes at most)
        const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `suggest:${interaction.id}`, time: 600000 }).catch(error => {

            // Returns nothing if the form was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Aborts if it was not submitted
        if (!modalInteraction) return;

        // Responds privately while the suggestion is published
        await modalInteraction.deferReply({ flags: discord.MessageFlags.Ephemeral });

        // Stores the text of the suggestion
        const content = modalInteraction.fields.getTextInputValue('content').trim();

        // Checks again if the member can make the suggestion, now with its text
        const limitReason = await client.functions.suggestions.checkLimits(interaction.member, content);

        // Warns about it if not
        if (limitReason) return modalInteraction.editReply({ ...await generateMessage('error', limitReason, createLocale.statusTitles.failed), flags: undefined });

        // Looks for the suggestions channel, as the filters are checked as if the suggestion was written there (with its exceptions of the filters)
        const suggestionsChannel = await client.functions.utils.fetch('channel', await client.functions.db.getConfig('suggestions.channelId'));

        // Warns if the channel could not be found
        if (!suggestionsChannel) return modalInteraction.editReply({ ...await generateMessage('error', createLocale.channelNotFound, createLocale.statusTitles.failed), flags: undefined });

        // Checks the text with the automatic moderation filters, which act by themselves if it breaks one
        if (!await client.functions.suggestions.checkFilters(interaction.member, content, suggestionsChannel)) return modalInteraction.editReply({ ...await generateMessage('error', createLocale.filtered, createLocale.statusTitles.failed), flags: undefined });

        // Publishes the suggestion
        const message = await client.functions.suggestions.createSuggestion(interaction.member, content);

        // Warns if the channel could not be found
        if (!message) return modalInteraction.editReply({ ...await generateMessage('error', createLocale.channelNotFound, createLocale.statusTitles.failed), flags: undefined });

        // Confirms that it was published, with a link to it
        await modalInteraction.editReply({ ...await generateMessage('secondaryCorrect', await client.functions.utils.parseLocale(createLocale.published, { url: message.url }), createLocale.statusTitles.published), flags: undefined });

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
        channel: []
    },
    defaultMemberPermissions: null,
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput
    }
};
