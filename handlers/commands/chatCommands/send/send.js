// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the ID of the channel provided, or the current one
        const destinationChannelId = interaction.options.get(locale.appData.options.channel.name)?.value ?? interaction.channelId;

        // Looks for the channel
        const destinationChannel = await client.functions.utils.fetch('channel', destinationChannelId);

        // Checks if the channel exists
        if (!destinationChannel || ![discord.ChannelType.GuildText, discord.ChannelType.GuildNews, discord.ChannelType.GuildNewsThread, discord.ChannelType.GuildPublicThread, discord.ChannelType.GuildPrivateThread].includes(destinationChannel.type)) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.invalidChannel}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the permissions that the member is missing on the channel
        const missingPermissions = await client.functions.utils.missingPermissions(destinationChannel, interaction.member, ['SendMessages']);

        // Returns an error if any permission is missing
        if (missingPermissions) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${await client.functions.utils.parseLocale(locale.noPermission, { channel: destinationChannel, missingPermissions: missingPermissions })}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the selected mode
        const type = interaction.options.get(locale.appData.options.type.name).value;

        // Generates a new modal
        const messageContentModal = new discord.ModalBuilder()
            .setTitle(locale.bodyModal.title)
            .setCustomId(`sendBody:${interaction.id}`);

        // Generates the only row of the modal
        const bodyRow = new discord.ActionRowBuilder().addComponents(

            // Adds a text field to the row
            new discord.TextInputBuilder()
                .setCustomId('body')
                .setLabel(locale.bodyModal.fieldTitle)
                .setPlaceholder(locale.bodyModal.fieldPlaceholder)
                .setStyle(discord.TextInputStyle.Paragraph)
                .setMaxLength(type === 'normal' ? 2000: 4000)
                .setRequired(true)
        );

        // Attaches the components to the modal
        messageContentModal.addComponents([bodyRow]);

        // Shows the modal to the user
        await interaction.showModal(messageContentModal);

        // Creates a filter to get the expected modal
        const modalsFilter = (modalInteraction) => modalInteraction.customId === `sendBody:${interaction.id}`;

        // Waits for the modal to be filled
        const body = await interaction.awaitModalSubmit({ filter: modalsFilter, time: 300000 }).then(async modalInteraction => {

            // Sends a confirmation message
            await modalInteraction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${locale.correct}`, locale.statusTitles.done) ], flags: discord.MessageFlags.Ephemeral});

            // Returns the field of the body
            return modalInteraction.fields.getField('body').value;

        }).catch(error => {

            // Returns nothing if the modal was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Aborts if a body was not provided in the expected time
        if (!body) return;

        // Checks if has to send an embed or a normal message
        if (type === 'embed') {

            // Sends an embed with the message
            await destinationChannel.send({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setDescription(body)]
            });

        } else if (type === 'normal') {

            // Sends the message in flat text
            await destinationChannel.send({ content: body });
        };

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
    defaultMemberPermissions: new discord.PermissionsBitField('Administrator'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'type',
                type: discord.ApplicationCommandOptionType.String,
                required: true,
                choices: [
                    {
                        choiceName: 'embed',
                        value: 'embed'
                    },
                    {
                        choiceName: 'normal',
                        value: 'normal'
                    }
                ]
            },
            {
                optionName: 'channel',
                type: discord.ApplicationCommandOptionType.Channel,
                required: false
            }
        ]
    }
};
