// Stores the maximum amount of winners of a giveaway
const MAX_WINNERS = 20;

// Stores the minimum and the maximum duration of a giveaway, in milliseconds
const MIN_DURATION = 60000, MAX_DURATION = 60 * 86400000;

// Stores how long the preparation of a giveaway can last, in milliseconds
const SETUP_TIME = 900000;

// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Function to generate a private message
        const generateMessage = async (color, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral });

        // If the member can not manage the giveaways, warns about it
        if (!await client.functions.giveaways.checkPermissions(interaction.member)) return interaction.reply(await generateMessage('error', locale.notAuthorized, locale.statusTitles.failed));

        // Stores the default values of the giveaways
        const defaults = await client.functions.db.getConfig('giveaways.defaults');

        // Function to generate a text field of a form
        const textField = (customId, label, { style = discord.TextInputStyle.Short, placeholder = null, value = null, required = true, maxLength = 100, description = null } = {}) => {

            // Generates the field
            const field = new discord.TextInputBuilder().setCustomId(customId).setStyle(style).setRequired(required).setMaxLength(maxLength);

            // Adds its placeholder, if it has one
            if (placeholder) field.setPlaceholder(placeholder);

            // Adds its value by default, if it has one
            if (value !== null) field.setValue(`${value}`);

            // Generates the label of the field
            const labelComponent = new discord.LabelBuilder().setLabel(label).setTextInputComponent(field);

            // Adds its explanation, if it has one
            if (description) labelComponent.setDescription(description);

            // Returns the field with its label
            return labelComponent;
        };

        // Shows the form of the giveaway
        await interaction.showModal(new discord.ModalBuilder()
            .setTitle(locale.modal.title)
            .setCustomId(`giveaway:${interaction.id}`)
            .addLabelComponents(
                textField('prize', locale.modal.prize, { placeholder: locale.modal.prizePlaceholder, maxLength: 200 }),
                textField('description', locale.modal.description, { style: discord.TextInputStyle.Paragraph, placeholder: locale.modal.descriptionPlaceholder, required: false, maxLength: 1000 }),
                textField('winners', locale.modal.winners, { value: defaults.winnersCount, maxLength: 2 }),
                textField('duration', locale.modal.duration, { placeholder: locale.modal.durationPlaceholder, value: client.functions.utils.formatDuration(defaults.duration), maxLength: 20, description: locale.modal.durationDescription })
            ));

        // Waits for the form to be submitted (10 minutes at most)
        const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `giveaway:${interaction.id}`, time: 600000 }).catch(error => {

            // Returns nothing if the form was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Aborts if it was not submitted
        if (!modalInteraction) return;

        // Stores the amount of winners
        const winnersCount = parseInt(modalInteraction.fields.getTextInputValue('winners').trim());

        // Warns if it is not valid
        if (!/^\d+$/.test(modalInteraction.fields.getTextInputValue('winners').trim()) || winnersCount < 1 || winnersCount > MAX_WINNERS) return modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidWinners, { maximum: MAX_WINNERS }), locale.statusTitles.failed));

        // Stores the written duration
        const durationText = modalInteraction.fields.getTextInputValue('duration').trim();

        // Stores the duration in milliseconds, if it is written correctly (like "1d 12h" or "30m")
        const duration = /^(\d+\s*[smhd]\s*)+$/i.test(durationText) ? await client.functions.utils.magnitudesToMs(durationText.replace(/(\d+)\s*([smhd])/gi, '$1$2 ').trim().split(/\s+/)) : 0;

        // Warns if it is not valid
        if (duration < MIN_DURATION || duration > MAX_DURATION) return modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidDuration, { maximum: client.functions.utils.formatDuration(MAX_DURATION) }), locale.statusTitles.failed));

        // Generates the draft of the giveaway, with the requirements by default
        const draft = {
            prize: modalInteraction.fields.getTextInputValue('prize').trim(),
            description: modalInteraction.fields.getTextInputValue('description').trim(),
            winnersCount: winnersCount,
            duration: duration,
            channelId: interaction.channelId,
            announceMode: defaults.announceMode,
            createEvent: defaults.createEvent,
            requirements: { memberAge: defaults.memberAge, accountAge: defaults.accountAge, messages: defaults.messages, voiceTime: defaults.voiceTime, level: defaults.level, requiredRoles: [], excludedRoles: [] }
        };

        // Stores the prefix of the custom IDs of the preparation
        const prefix = `giveawaySetup:${interaction.id}`;

        // Function to generate the panel of the preparation of the giveaway
        const renderSetup = async () => {

            // Generates the embed with the summary of the giveaway
            const embed = new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`🎉 ${locale.setup.title}`)
                .setDescription(`${locale.setup.description}.\n\n**${client.functions.utils.truncate(draft.prize, 250)}**${draft.description ? `\n${client.functions.utils.truncate(draft.description, 1000)}` : ''}`)
                .addFields(
                    { name: locale.setup.winners, value: `${draft.winnersCount}`, inline: true },
                    { name: locale.setup.duration, value: client.functions.utils.formatDuration(draft.duration), inline: true },
                    { name: locale.setup.channel, value: `<#${draft.channelId}>`, inline: true },
                    { name: locale.setup.announcement, value: locale.setup.announceModes[draft.announceMode], inline: true },
                    { name: locale.setup.event, value: draft.createEvent ? locale.setup.eventStates.enabled : locale.setup.eventStates.disabled, inline: true },
                    { name: locale.setup.requirements, value: client.functions.utils.truncate((await client.functions.giveaways.describeRequirements(draft.requirements)).map(text => `• ${text}`).join('\n'), 1024), inline: false }
                );

            // Returns the panel, with the selectors of the channel and of the roles, and the buttons
            return { embeds: [embed], components: [
                new discord.ActionRowBuilder().addComponents(new discord.ChannelSelectMenuBuilder().setCustomId(`${prefix}:channel`).setPlaceholder(locale.setup.channelPlaceholder).setChannelTypes(discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement).setDefaultChannels(draft.channelId)),
                new discord.ActionRowBuilder().addComponents(new discord.RoleSelectMenuBuilder().setCustomId(`${prefix}:requiredRoles`).setPlaceholder(locale.setup.requiredRolesPlaceholder).setMinValues(0).setMaxValues(10).setDefaultRoles(draft.requirements.requiredRoles)),
                new discord.ActionRowBuilder().addComponents(new discord.RoleSelectMenuBuilder().setCustomId(`${prefix}:excludedRoles`).setPlaceholder(locale.setup.excludedRolesPlaceholder).setMinValues(0).setMaxValues(10).setDefaultRoles(draft.requirements.excludedRoles)),
                new discord.ActionRowBuilder().addComponents(
                    new discord.ButtonBuilder().setCustomId(`${prefix}:minimums`).setLabel(locale.setup.minimums).setEmoji('📏').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:announceMode`).setLabel(locale.setup.changeAnnouncement).setEmoji('📣').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:createEvent`).setLabel(locale.setup.changeEvent).setEmoji('📅').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:publish`).setLabel(locale.setup.publish).setEmoji('🎉').setStyle(discord.ButtonStyle.Success),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:cancel`).setLabel(locale.setup.cancel).setEmoji('✖️').setStyle(discord.ButtonStyle.Danger)
                )
            ] };
        };

        // Shows the panel of the preparation privately
        const setupMessage = await modalInteraction.reply({ ...await renderSetup(), flags: discord.MessageFlags.Ephemeral, withResponse: true }).then(response => response.resource.message);

        // Waits for the changes of the preparation, only of the member who is preparing it
        const collector = setupMessage.createMessageComponentCollector({ filter: component => component.user.id === interaction.user.id && component.customId.startsWith(prefix), time: SETUP_TIME });

        // When a change is made
        collector.on('collect', async component => {

            try {

                // Stores the action
                const action = component.customId.split(':')[2];

                // Depending on the action
                switch (action) {

                    // If the channel was chosen
                    case 'channel':

                        // Stores it
                        draft.channelId = component.values[0] || draft.channelId;

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If the required or the excluded roles were chosen
                    case 'requiredRoles':
                    case 'excludedRoles':

                        // Stores them
                        draft.requirements[action] = component.values;

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If the minimums have to be changed
                    case 'minimums': {

                        // Shows the form of the minimums, with the current values (in days and hours)
                        await component.showModal(new discord.ModalBuilder()
                            .setTitle(locale.setup.minimumsModal.title)
                            .setCustomId(`${prefix}:minimumsModal:${component.id}`)
                            .addLabelComponents(
                                textField('memberAge', locale.setup.minimumsModal.memberAge, { placeholder: locale.setup.minimumsModal.hint, value: Math.round(draft.requirements.memberAge / 86400000), maxLength: 5 }),
                                textField('accountAge', locale.setup.minimumsModal.accountAge, { placeholder: locale.setup.minimumsModal.hint, value: Math.round(draft.requirements.accountAge / 86400000), maxLength: 5 }),
                                textField('messages', locale.setup.minimumsModal.messages, { placeholder: locale.setup.minimumsModal.hint, value: draft.requirements.messages, maxLength: 7 }),
                                textField('voiceTime', locale.setup.minimumsModal.voiceTime, { placeholder: locale.setup.minimumsModal.hint, value: Math.round(draft.requirements.voiceTime / 3600000), maxLength: 6 }),
                                textField('level', locale.setup.minimumsModal.level, { placeholder: locale.setup.minimumsModal.hint, value: draft.requirements.level, maxLength: 4 })
                            ));

                        // Waits for the form to be submitted (5 minutes at most)
                        const minimumsInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:minimumsModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!minimumsInteraction) return;

                        // Stores the written values
                        const values = ['memberAge', 'accountAge', 'messages', 'voiceTime', 'level'].map(field => minimumsInteraction.fields.getTextInputValue(field).trim() || '0');

                        // Warns if any of them is not a whole number
                        if (values.some(value => !/^\d+$/.test(value))) return minimumsInteraction.reply(await generateMessage('error', locale.setup.invalidNumber, locale.statusTitles.failed));

                        // Stores the values (the days and the hours in milliseconds)
                        Object.assign(draft.requirements, { memberAge: parseInt(values[0]) * 86400000, accountAge: parseInt(values[1]) * 86400000, messages: parseInt(values[2]), voiceTime: parseInt(values[3]) * 3600000, level: parseInt(values[4]) });

                        // Updates the panel
                        await minimumsInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

                    // If the way to announce the winners has to be switched
                    case 'announceMode':

                        // Switches it
                        draft.announceMode = draft.announceMode === 'reply' ? 'edit' : 'reply';

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If it has to be switched whether a scheduled event of the server is shown
                    case 'createEvent':

                        // Switches it
                        draft.createEvent = !draft.createEvent;

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If the preparation has to be discarded
                    case 'cancel':

                        // Stops waiting for changes
                        collector.stop('cancelled');

                        // Shows that it was discarded
                        await component.update({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.setup.cancelled}.`, locale.statusTitles.cancelled) ], components: [] });

                        // Exits the switch
                        break;

                    // If the giveaway has to be published
                    case 'publish': {

                        // Looks for the chosen channel
                        const channel = await client.functions.utils.fetch('channel', draft.channelId);

                        // Warns if it no longer exists, or the bot can not send messages in it
                        if (!channel || await client.functions.utils.missingPermissions(channel, client.baseGuild.members.me, ['ViewChannel', 'SendMessages', 'EmbedLinks'])) return component.reply(await generateMessage('error', locale.setup.channelPermissions, locale.statusTitles.failed));

                        // Stops waiting for changes
                        collector.stop('published');

                        // Acknowledges the button while the giveaway is published
                        await component.deferUpdate();

                        // Generates the giveaway
                        const giveaway = await client.functions.db.genData('giveaway', {
                            giveawayId: await client.functions.utils.generateSid(),
                            prize: draft.prize,
                            description: draft.description || undefined,
                            winnersCount: draft.winnersCount,
                            hostId: interaction.user.id,
                            channelId: channel.id,
                            requirements: draft.requirements,
                            announceMode: draft.announceMode,
                            createEvent: draft.createEvent,
                            participants: [],
                            winners: [],
                            createdTimestamp: Date.now(),
                            endTimestamp: Date.now() + draft.duration
                        });

                        // Publishes it in the channel, and deletes it if it can not be published
                        const message = await channel.send(await client.functions.giveaways.renderGiveaway(giveaway)).catch(async error => {

                            // Deletes the giveaway
                            await client.functions.db.delData('giveaway', giveaway.giveawayId);

                            // Throws the error, so it is handled
                            throw error;
                        });

                        // Stores its message
                        giveaway.messageId = message.id;

                        // Saves the giveaway
                        await giveaway.save();

                        // Records it
                        await client.functions.giveaways.logEvent(giveaway, 'started', { moderator: interaction.user });

                        // Creates its event of the server, if it has to be shown, storing whether it could be created
                        const eventCreated = draft.createEvent ? await client.functions.giveaways.createEvent(giveaway, message.url) : true;

                        // Shows that it was published, warning if the event could not be created
                        await component.editReply({ embeds: [ await client.functions.utils.statusEmbed(eventCreated ? 'secondaryCorrect' : 'warning', `${await client.functions.utils.parseLocale(locale.setup.published, { url: message.url })}.${eventCreated ? '' : `\n${locale.setup.eventFailed}.`}`, locale.statusTitles.published) ], components: [] });

                        // Exits the switch
                        break;
                    };
                };

            } catch (error) {

                // Executes the error handler
                await client.functions.managers.interactionError(error, component);
            };
        });

        // When the preparation ends
        collector.on('end', async (collected, reason) => {

            // If it expired, shows it (ignoring the errors, as the message can be already gone)
            if (reason === 'time') await modalInteraction.editReply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.setup.expired}.`, locale.statusTitles.unavailable) ], components: [] }).catch(() => null);
        });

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
    defaultMemberPermissions: new discord.PermissionsBitField('ManageEvents'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput
    }
};
