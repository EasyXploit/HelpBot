// Stores the maximum amount of winners of a giveaway
const MAX_WINNERS = 20;

// Stores the minimum and the maximum duration of a giveaway, in milliseconds
const MIN_DURATION = 60000, MAX_DURATION = 60 * 86400000;

// Stores how long the preparation of a giveaway can last, in milliseconds
const SETUP_TIME = 900000;

// Stores the maximum time to claim a prize, in hours
const MAX_CLAIM_HOURS = 720;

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

        // Stores the duration in milliseconds, if it is written correctly (like "1d 12h" or "30m")
        const duration = await client.functions.giveaways.parseDuration(modalInteraction.fields.getTextInputValue('duration'));

        // Warns if it is not valid
        if (duration < MIN_DURATION || duration > MAX_DURATION) return modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidDuration, { maximum: client.functions.utils.formatDuration(MAX_DURATION) }), locale.statusTitles.failed));

        // Stores which requirements can be used, as the activity and the level depend on the engagement module
        const available = await client.functions.giveaways.getAvailableRequirements();

        // Generates the draft of the giveaway, with the requirements by default
        const draft = {
            prize: modalInteraction.fields.getTextInputValue('prize').trim(),
            description: modalInteraction.fields.getTextInputValue('description').trim(),
            winnersCount: winnersCount,
            duration: duration,
            channelId: interaction.channelId,
            announceMode: defaults.announceMode,
            createEvent: defaults.createEvent,
            claimTime: defaults.claimTime,
            delivery: { channelId: await client.functions.db.getConfig('giveaways.delivery.channelId') || '', mentions: await client.functions.db.getConfig('giveaways.delivery.mentions') || [], dmUserIds: await client.functions.db.getConfig('giveaways.delivery.dmUserIds') || [] },
            startTimestamp: null,
            recurrence: null,
            requirements: { memberAge: defaults.memberAge, accountAge: defaults.accountAge, messages: available.messages ? defaults.messages : 0, voiceTime: available.voiceTime ? defaults.voiceTime : 0, activityDays: defaults.activityDays || 30, level: available.level ? defaults.level : 0, warnDays: available.warns ? defaults.warnDays || 0 : 0, requiredRoles: [], excludedRoles: [], excludedUsers: [] }
        };

        // Stores the prefix of the custom IDs of the preparation
        const prefix = `giveawaySetup:${interaction.id}`;

        // Function to get the text of the repetition of the giveaway
        const recurrenceText = async () => {

            // Returns that it is not repeated, if so
            if (!draft.recurrence) return locale.setup.noRepeat;

            // Stores how often it is repeated
            const frequency = await client.functions.utils.parseLocale(locale.setup.frequencies[draft.recurrence.unit][draft.recurrence.every === 1 ? 'one' : 'other'], { count: draft.recurrence.every });

            // Stores when it stops being repeated
            const end = draft.recurrence.repetitionsLimit > 0 ? await client.functions.utils.parseLocale(locale.setup.repetitionsLimit, { count: draft.recurrence.repetitionsLimit }) : draft.recurrence.untilTimestamp > 0 ? await client.functions.utils.parseLocale(locale.setup.until, { time: `<t:${Math.floor(draft.recurrence.untilTimestamp / 1000)}:f>` }) : locale.setup.forever;

            // Stores the extra settings of the repetitions
            const extras = [draft.recurrence.winnerCooldown > 0 ? await client.functions.utils.parseLocale(locale.setup.cooldown, { time: client.functions.utils.formatDuration(draft.recurrence.winnerCooldown) }) : null, draft.recurrence.deletePrevious ? locale.setup.deletesPrevious : null].filter(Boolean);

            // Returns the text
            return `${frequency}, ${end}${extras.length > 0 ? `\n${extras.join('\n')}` : ''}`;
        };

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
                    { name: locale.setup.start, value: draft.startTimestamp ? `<t:${Math.floor(draft.startTimestamp / 1000)}:f>` : locale.setup.startNow, inline: true },
                    { name: locale.setup.claim, value: draft.claimTime > 0 ? client.functions.utils.formatDuration(draft.claimTime) : locale.setup.noClaim, inline: true },
                    { name: locale.setup.delivery, value: client.functions.utils.truncate(await client.functions.giveaways.formatDelivery(draft.delivery), 1024), inline: false },
                    { name: locale.setup.repeat, value: await recurrenceText(), inline: true },
                    { name: locale.setup.requirements, value: client.functions.utils.truncate((await client.functions.giveaways.describeRequirements(draft.requirements)).map(text => `• ${text}`).join('\n'), 1024), inline: false }
                );

            // Returns the panel, with the selectors of the channel, of the required roles and of the members and roles that can not take part, and the buttons
            return { embeds: [embed], components: [
                new discord.ActionRowBuilder().addComponents(new discord.ChannelSelectMenuBuilder().setCustomId(`${prefix}:channel`).setPlaceholder(locale.setup.channelPlaceholder).setChannelTypes(discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement).setDefaultChannels(draft.channelId)),
                new discord.ActionRowBuilder().addComponents(new discord.RoleSelectMenuBuilder().setCustomId(`${prefix}:requiredRoles`).setPlaceholder(locale.setup.requiredRolesPlaceholder).setMinValues(0).setMaxValues(10).setDefaultRoles(draft.requirements.requiredRoles)),
                new discord.ActionRowBuilder().addComponents(new discord.MentionableSelectMenuBuilder().setCustomId(`${prefix}:excluded`).setPlaceholder(locale.setup.excludedPlaceholder).setMinValues(0).setMaxValues(10).setDefaultValues([...draft.requirements.excludedRoles.map(roleId => ({ id: roleId, type: discord.SelectMenuDefaultValueType.Role })), ...draft.requirements.excludedUsers.map(userId => ({ id: userId, type: discord.SelectMenuDefaultValueType.User }))])),
                new discord.ActionRowBuilder().addComponents(
                    new discord.ButtonBuilder().setCustomId(`${prefix}:minimums`).setLabel(locale.setup.minimums).setEmoji('📏').setStyle(discord.ButtonStyle.Secondary),
                    ...(available.messages || available.voiceTime ? [new discord.ButtonBuilder().setCustomId(`${prefix}:activity`).setLabel(locale.setup.activity).setEmoji('📊').setStyle(discord.ButtonStyle.Secondary)] : []),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:announceMode`).setLabel(locale.setup.changeAnnouncement).setEmoji('📣').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:createEvent`).setLabel(locale.setup.changeEvent).setEmoji('📅').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:start`).setLabel(locale.setup.changeStart).setEmoji('⏰').setStyle(discord.ButtonStyle.Secondary)
                ),
                new discord.ActionRowBuilder().addComponents(
                    new discord.ButtonBuilder().setCustomId(`${prefix}:claim`).setLabel(locale.setup.changeClaim).setEmoji('🎁').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:repeat`).setLabel(locale.setup.changeRepeat).setEmoji('🔁').setStyle(discord.ButtonStyle.Secondary),
                    new discord.ButtonBuilder().setCustomId(`${prefix}:delivery`).setLabel(locale.setup.changeDelivery).setEmoji('📬').setStyle(discord.ButtonStyle.Secondary),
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

                    // If the required roles were chosen
                    case 'requiredRoles':

                        // Stores them
                        draft.requirements.requiredRoles = component.values;

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If the members and roles that can not take part were chosen
                    case 'excluded':

                        // Stores the roles
                        draft.requirements.excludedRoles = [...component.roles.keys()];

                        // Stores the members
                        draft.requirements.excludedUsers = [...component.users.keys()];

                        // Updates the panel
                        await component.update(await renderSetup());

                        // Exits the switch
                        break;

                    // If the minimums have to be changed
                    case 'minimums': {

                        // Shows the form of the minimums, with the current values
                        await component.showModal(await client.functions.giveaways.buildMinimumsModal(`${prefix}:minimumsModal:${component.id}`, draft.requirements));

                        // Waits for the form to be submitted (5 minutes at most)
                        const minimumsInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:minimumsModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!minimumsInteraction) return;

                        // Reads the minimums
                        const minimumsResult = await client.functions.giveaways.readMinimumsModal(minimumsInteraction);

                        // Warns if they are not valid
                        if (minimumsResult.error) return minimumsInteraction.reply(await generateMessage('error', minimumsResult.error, locale.statusTitles.failed));

                        // Stores them
                        Object.assign(draft.requirements, minimumsResult.minimums);

                        // Updates the panel
                        await minimumsInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

                    // If the minimum activity has to be changed
                    case 'activity': {

                        // Shows the form of the activity, with the current values
                        await component.showModal(await client.functions.giveaways.buildActivityModal(`${prefix}:activityModal:${component.id}`, draft.requirements));

                        // Waits for the form to be submitted (5 minutes at most)
                        const activityInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:activityModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!activityInteraction) return;

                        // Reads the activity
                        const activityResult = await client.functions.giveaways.readActivityModal(activityInteraction);

                        // Warns if it is not valid
                        if (activityResult.error) return activityInteraction.reply(await generateMessage('error', activityResult.error, locale.statusTitles.failed));

                        // Stores it
                        Object.assign(draft.requirements, activityResult.activity);

                        // Updates the panel
                        await activityInteraction.update(await renderSetup());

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

                    // If the start has to be changed
                    case 'start': {

                        // Shows the form of the start, with the current one
                        await component.showModal(await client.functions.giveaways.buildStartModal(`${prefix}:startModal:${component.id}`, { startTimestamp: draft.startTimestamp }));

                        // Waits for the form to be submitted (5 minutes at most)
                        const startInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:startModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!startInteraction) return;

                        // Reads the start
                        const startResult = await client.functions.giveaways.readStartModal(startInteraction);

                        // Warns if it is not valid
                        if (startResult.error) return startInteraction.reply(await generateMessage('error', startResult.error, locale.statusTitles.failed));

                        // Stores the start (or none, if it is published at once)
                        draft.startTimestamp = startResult.startTimestamp;

                        // Updates the panel
                        await startInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

                    // If who is notified to deliver the prizes has to be changed
                    case 'delivery': {

                        // Shows the form of who is notified, with the current ones
                        await component.showModal(await client.functions.giveaways.buildDeliveryModal(`${prefix}:deliveryModal:${component.id}`, draft.delivery));

                        // Waits for the form to be submitted (5 minutes at most)
                        const deliveryInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:deliveryModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!deliveryInteraction) return;

                        // Stores who is notified
                        draft.delivery = await client.functions.giveaways.readDeliveryModal(deliveryInteraction);

                        // Updates the panel
                        await deliveryInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

                    // If the time to claim the prize has to be changed
                    case 'claim': {

                        // Shows the form of the time to claim the prize, with the current one (in hours)
                        await component.showModal(new discord.ModalBuilder()
                            .setTitle(locale.setup.claimModal.title)
                            .setCustomId(`${prefix}:claimModal:${component.id}`)
                            .addLabelComponents(textField('hours', locale.setup.claimModal.hours, { value: Math.round(draft.claimTime / 3600000), maxLength: 3, description: locale.setup.claimModal.description })));

                        // Waits for the form to be submitted (5 minutes at most)
                        const claimInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:claimModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!claimInteraction) return;

                        // Stores the written hours
                        const hoursText = claimInteraction.fields.getTextInputValue('hours').trim() || '0';

                        // Warns if they are not valid
                        if (!/^\d+$/.test(hoursText) || parseInt(hoursText) > MAX_CLAIM_HOURS) return claimInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.setup.invalidClaimHours, { maximum: MAX_CLAIM_HOURS }), locale.statusTitles.failed));

                        // Stores the time to claim the prize, in milliseconds
                        draft.claimTime = parseInt(hoursText) * 3600000;

                        // Updates the panel
                        await claimInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

                    // If the repetition has to be changed
                    case 'repeat': {

                        // Shows the form of the repetition, with the current values (or the ones by default)
                        await component.showModal(await client.functions.giveaways.buildRepeatModal(`${prefix}:repeatModal:${component.id}`, draft.recurrence || { unit: 'none', every: 1, repetitionsLimit: 0, untilTimestamp: 0, winnerCooldown: 0, deletePrevious: false }));

                        // Waits for the form to be submitted (5 minutes at most)
                        const repeatInteraction = await component.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `${prefix}:repeatModal:${component.id}`, time: 300000 }).catch(() => null);

                        // Aborts if it was not submitted
                        if (!repeatInteraction) return;

                        // Reads the repetition
                        const result = await client.functions.giveaways.readRepeatModal(repeatInteraction, { duration: draft.duration });

                        // Warns if it is not valid
                        if (result.error) return repeatInteraction.reply(await generateMessage('error', result.error, locale.statusTitles.failed));

                        // Stores the repetition (or none, if it is not repeated)
                        draft.recurrence = result.recurrence;

                        // Updates the panel
                        await repeatInteraction.update(await renderSetup());

                        // Exits the switch
                        break;
                    };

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

                        // Warns if the scheduled start has passed while it was being prepared
                        if (draft.startTimestamp && draft.startTimestamp <= Date.now()) return component.reply(await generateMessage('error', locale.setup.startPassed, locale.statusTitles.failed));

                        // Stops waiting for changes
                        collector.stop('published');

                        // Acknowledges the button while the giveaway is published
                        await component.deferUpdate();

                        // Stores the settings shared by the giveaway and by its repetitions
                        const settings = {
                            prize: draft.prize,
                            description: draft.description || undefined,
                            winnersCount: draft.winnersCount,
                            duration: draft.duration,
                            channelId: channel.id,
                            requirements: draft.requirements,
                            announceMode: draft.announceMode,
                            createEvent: draft.createEvent,
                            claimTime: draft.claimTime,
                            delivery: draft.delivery
                        };

                        // If it is repeated
                        if (draft.recurrence) {

                            // Generates the recurring giveaway, whose first repetition is published at the start
                            const recurring = await client.functions.db.genData('recurringGiveaway', {
                                recurringId: await client.functions.utils.generateSid(),
                                hostId: interaction.user.id,
                                template: settings,
                                frequency: { unit: draft.recurrence.unit, every: draft.recurrence.every },
                                nextTimestamp: draft.startTimestamp || Date.now(),
                                repetitionsLimit: draft.recurrence.repetitionsLimit,
                                untilTimestamp: draft.recurrence.untilTimestamp,
                                winnerCooldown: draft.recurrence.winnerCooldown,
                                deletePrevious: draft.recurrence.deletePrevious,
                                createdTimestamp: Date.now()
                            });

                            // If it starts later, shows when, and exits the switch
                            if (draft.startTimestamp) {

                                // Shows that it was scheduled
                                await component.editReply({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${await client.functions.utils.parseLocale(locale.setup.recurringScheduled, { time: `<t:${Math.floor(draft.startTimestamp / 1000)}:f>`, id: recurring.recurringId })}.`, locale.statusTitles.scheduled) ], components: [] });

                                // Exits the switch
                                break;
                            };

                            // Publishes the first repetition
                            const result = await client.functions.giveaways.createFromRecurring(recurring, { moderator: interaction.user });

                            // Shows that it was published, warning if the event could not be created (or that it could not be published)
                            await component.editReply({ embeds: [ result ? await client.functions.utils.statusEmbed(result.eventCreated ? 'secondaryCorrect' : 'warning', `${await client.functions.utils.parseLocale(locale.setup.recurringPublished, { url: result.message.url, id: recurring.recurringId })}.${result.eventCreated ? '' : `\n${locale.setup.eventFailed}.`}`, locale.statusTitles.published) : await client.functions.utils.statusEmbed('error', `${locale.setup.channelPermissions}.`, locale.statusTitles.failed) ], components: [] });

                            // Exits the switch
                            break;
                        };

                        // Generates the giveaway, as scheduled until it is published
                        const giveaway = await client.functions.db.genData('giveaway', {
                            ...settings,
                            giveawayId: await client.functions.utils.generateSid(),
                            status: 'scheduled',
                            hostId: interaction.user.id,
                            participants: [],
                            winners: [],
                            createdTimestamp: Date.now(),
                            startTimestamp: draft.startTimestamp || Date.now(),
                            endTimestamp: (draft.startTimestamp || Date.now()) + draft.duration
                        });

                        // If it starts later, shows when, and exits the switch
                        if (draft.startTimestamp) {

                            // Records it
                            await client.functions.giveaways.logEvent(giveaway, 'scheduled', { moderator: interaction.user });

                            // Shows that it was scheduled
                            await component.editReply({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${await client.functions.utils.parseLocale(locale.setup.scheduled, { time: `<t:${Math.floor(draft.startTimestamp / 1000)}:f>`, id: giveaway.giveawayId })}.`, locale.statusTitles.scheduled) ], components: [] });

                            // Exits the switch
                            break;
                        };

                        // Publishes it
                        const result = await client.functions.giveaways.publishGiveaway(giveaway, { moderator: interaction.user });

                        // Shows that it was published, warning if the event could not be created (or that it could not be published)
                        await component.editReply({ embeds: [ result ? await client.functions.utils.statusEmbed(result.eventCreated ? 'secondaryCorrect' : 'warning', `${await client.functions.utils.parseLocale(locale.setup.published, { url: result.message.url })}.${result.eventCreated ? '' : `\n${locale.setup.eventFailed}.`}`, locale.statusTitles.published) : await client.functions.utils.statusEmbed('error', `${locale.setup.channelPermissions}.`, locale.statusTitles.failed) ], components: [] });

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
