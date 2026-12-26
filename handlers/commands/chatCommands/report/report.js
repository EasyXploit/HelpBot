// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the option of the reported member
        const reportedMemberOption = interaction.options.get(locale.appData.options.member.name);

        // Looks for the reported member, if it was provided
        const reportedMember = reportedMemberOption ? (await client.functions.utils.fetch('member', reportedMemberOption.value) || reportedMemberOption.user) : null;

        // Checks if the member can make the report before asking for the reason
        const blockedReply = await client.functions.reports.checkReport(interaction.member, { targetUserId: reportedMember ? reportedMember.id : null });

        // Responds with the reason if not
        if (blockedReply) return interaction.reply(blockedReply);

        // Stores the report if it is provided as parameter
        const reportOption = interaction.options.get(locale.appData.options.body.name);

        // Executes the report handler if the report has been provided as a parameter
        if (reportOption) return await client.functions.reports.sendReport(interaction, null, reportOption.value, reportedMember);

        // Generates a new modal
        const reasonModal = new discord.ModalBuilder()
            .setTitle(locale.bodyModal.title)
            .setCustomId(`reportReason:${interaction.id}`);

        // Generates the only modal row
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
        const modalsFilter = (modalInteraction) => modalInteraction.customId === `reportReason:${interaction.id}`;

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
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'body',
                type: discord.ApplicationCommandOptionType.String,
                required: false
            },

            {
                optionName: 'member',
                type: discord.ApplicationCommandOptionType.User,
                required: false
            }
        ]
    }
};
