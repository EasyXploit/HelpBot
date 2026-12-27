// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the reported message
        const reportedMessage = interaction.options._hoistedOptions[0].message;

        // Looks for its suggestion, if it is a message of the bot (as the suggestions are published by the bot, but written by their authors)
        const suggestion = reportedMessage.author.id === client.user.id ? await client.functions.suggestions.getByMessage(reportedMessage.id) : null;

        // Stores the author of the reported message, which is the author of the suggestion if it is one
        const messageAuthor = suggestion ? await client.users.fetch(suggestion.authorId).catch(() => reportedMessage.author) : reportedMessage.author;

        // Looks for the target member or, if it is no longer in the guild, uses its user to be able to report it anyway
        const reportedMember = await client.functions.utils.fetch('member', messageAuthor.id) || messageAuthor;

        // Returns an error if the member has not been found
        if (!reportedMember) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.memberNotFound}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Returns an error if the member has tried to report himself
        if (reportedMember.id === interaction.member.id) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.cantReportYourself}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Checks if the member can make the report before asking for the reason
        const blockedReply = await client.functions.reports.checkReport(interaction.member, { targetUserId: messageAuthor.id, messageId: interaction.options._hoistedOptions[0].message.id });

        // Responds with the reason if not
        if (blockedReply) return interaction.reply(blockedReply);

        // Generates a new modal
        const reasonModal = new discord.ModalBuilder()
            .setTitle(locale.bodyModal.title)
            .setCustomId(`reportMessageReason:${interaction.id}`);

        // Generates the only row of the modal
        const bodyRow = new discord.ActionRowBuilder().addComponents(

            // Adds a text field to the row
            new discord.TextInputBuilder()
                .setCustomId('body')
                .setLabel(locale.bodyModal.fieldTitle)
                .setPlaceholder(locale.bodyModal.fieldPlaceholder)
                .setStyle(discord.TextInputStyle.Paragraph)
                .setRequired(true)
        );

        // Attaches the components to the modal
        reasonModal.addComponents([bodyRow]);

        // Shows the modal to the user
        await interaction.showModal(reasonModal);

        // Creates a filter to get the expected modal
        const modalsFilter = (modalInteraction) => modalInteraction.customId === `reportMessageReason:${interaction.id}`;

        // Waits for the modal to be filled
        const reason = await interaction.awaitModalSubmit({ filter: modalsFilter, time: 300000 }).then(async modalInteraction => {

            // Acknowledges the modal at once, as sending the report can take longer than Discord allows to respond
            await modalInteraction.deferReply({ flags: discord.MessageFlags.Ephemeral });

            // Obtains the field of the body
            const reportReason = modalInteraction.fields.getField('body').value;

            // Executes the reports manager
            await client.functions.reports.sendReport(interaction, modalInteraction, reportReason, reportedMember);

        }).catch(error => {

            // Returns nothing if the modal was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Aborts if a reason was not provided in the expected time
        if (!reason) return;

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
    defaultMemberPermissions: null,
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.Message
    }
};
