// Stores the minimum and the maximum duration of each repetition, in milliseconds
const MIN_DURATION = 60000, MAX_DURATION = 60 * 86400000;

// Stores the maximum amount of winners of a giveaway
const MAX_WINNERS = 20;

// Stores the maximum time to claim a prize, in hours
const MAX_CLAIM_HOURS = 720;

// Function to handle the buttons of the panel of the recurring giveaways (their custom ID is "giveawayRecurring:<recurring ID>:<action>:<giveaway to go back to>")
export default async (interaction) => {

    try {

        // Stores the translations
        const locale = client.locale.handlers.buttons.giveawayRecurring;

        // Function to generate a private message
        const generateMessage = async (color, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the ID of the recurring giveaway, the action to perform and the giveaway to go back to
        const [, recurringId, action, backId] = interaction.customId.split(':');

        // If the module is disabled, warns about it
        if (!await client.functions.db.getConfig('system.modules.giveaways')) return await interaction.reply(await generateMessage('information', locale.disabled, locale.statusTitles.unavailable));

        // If the member can not manage the giveaways, warns about it
        if (!interaction.member || !await client.functions.giveaways.checkPermissions(interaction.member)) return await interaction.reply(await generateMessage('error', locale.notAuthorized, locale.statusTitles.failed));

        // Looks for the recurring giveaway
        const recurring = await client.functions.db.getData('recurringGiveaway', recurringId);

        // If it no longer exists, warns about it
        if (!recurring) return await interaction.reply(await generateMessage('error', locale.notFound, locale.statusTitles.failed));

        // Function to show the result in the panel, with a button to go back to it
        const showResult = async (target, color, text, title) => await target.update({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${recurringId}:panel${backId ? `:${backId}` : ''}`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });

        // If the member wants to open the panel (or go back to it), shows it
        if (action === 'panel') return await interaction.update({ ...await client.functions.giveaways.renderRecurringPanel(recurring, backId), flags: undefined });

        // Stores the statuses in which each action can be performed
        const allowedStatuses = { pause: ['active'], resume: ['paused'], edit: ['active', 'paused'], editRepeat: ['active', 'paused'], editDelivery: ['active', 'paused'], stop: ['active', 'paused'] };

        // Aborts if the action does not exist
        if (!allowedStatuses[action]) return;

        // If the recurring giveaway has changed and the action can no longer be performed, updates the panel and warns about it
        if (!allowedStatuses[action].includes(recurring.status)) {

            // Updates the panel
            await interaction.update({ ...await client.functions.giveaways.renderRecurringPanel(recurring, backId), flags: undefined });

            // Warns that the action can no longer be performed
            return await interaction.followUp(await generateMessage('information', locale.outdated, locale.statusTitles.unavailable));
        };

        // Depending on the action
        switch (action) {

            // If it has to be paused
            case 'pause':

                // Marks it as paused
                recurring.status = 'paused';

                // Saves it
                await recurring.save();

                // Shows the result
                return await showResult(interaction, 'secondaryCorrect', locale.paused, locale.statusTitles.done);

            // If it has to be resumed
            case 'resume':

                // Skips the repetitions that should have been published while it was paused
                while (recurring.nextTimestamp <= Date.now()) recurring.nextTimestamp = await client.functions.utils.dateTime.addInterval(recurring.nextTimestamp, recurring.frequency.unit, recurring.frequency.every);

                // Marks it as active, or as ended if the next repetition would be after its end
                recurring.status = recurring.untilTimestamp > 0 && recurring.nextTimestamp > recurring.untilTimestamp ? 'ended' : 'active';

                // Saves it
                await recurring.save();

                // Shows the result, with when the next repetition is published (or that it has ended)
                return await showResult(interaction, 'secondaryCorrect', recurring.status === 'ended' ? locale.endedOnResume : await client.functions.utils.parseLocale(locale.resumed, { time: `<t:${Math.floor(recurring.nextTimestamp / 1000)}:f>` }), locale.statusTitles.done);

            // If it has to be stopped
            case 'stop':

                // Marks it as ended
                recurring.status = 'ended';

                // Saves it
                await recurring.save();

                // Shows the result
                return await showResult(interaction, 'secondaryCorrect', locale.stopped, locale.statusTitles.done);

            // If who is notified to deliver the prizes of the next repetitions has to be changed
            case 'editDelivery': {

                // Shows the form of who is notified, with the current ones
                await interaction.showModal(await client.functions.giveaways.buildDeliveryModal(`giveawayRecurringDelivery:${interaction.id}`, recurring.template.delivery || {}));

                // Waits for the form to be submitted (5 minutes at most)
                const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `giveawayRecurringDelivery:${interaction.id}`, time: 300000 }).catch(() => null);

                // Aborts if it was not submitted
                if (!modalInteraction) return;

                // Stores who is notified
                recurring.template.delivery = await client.functions.giveaways.readDeliveryModal(modalInteraction);

                // Saves the recurring giveaway
                await recurring.save();

                // Shows the result
                return await showResult(modalInteraction, 'secondaryCorrect', locale.edited, locale.statusTitles.done);
            };

            // If how often it is repeated, until when, the wait of its winners or the deletion of the previous repetition have to be changed
            case 'editRepeat': {

                // Shows the form of the repetition, with the current values
                await interaction.showModal(await client.functions.giveaways.buildRepeatModal(`giveawayRecurringRepeat:${interaction.id}`, { unit: recurring.frequency.unit, every: recurring.frequency.every, repetitionsLimit: recurring.repetitionsLimit, untilTimestamp: recurring.untilTimestamp, winnerCooldown: recurring.winnerCooldown, deletePrevious: recurring.deletePrevious }, { allowNone: false }));

                // Waits for the form to be submitted (5 minutes at most)
                const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `giveawayRecurringRepeat:${interaction.id}`, time: 300000 }).catch(() => null);

                // Aborts if it was not submitted
                if (!modalInteraction) return;

                // Reads the repetition, which needs more repetitions than the ones already published if it ends after an amount of them
                const result = await client.functions.giveaways.readRepeatModal(modalInteraction, { duration: recurring.template.duration, minimumRepetitions: Math.max(2, recurring.repetitionsDone + 1) });

                // Warns if it is not valid
                if (result.error) return await modalInteraction.reply(await generateMessage('error', result.error, locale.statusTitles.failed));

                // Stores the last repetition, if any
                const lastGiveaway = recurring.lastGiveawayId ? await client.functions.db.getData('giveaway', recurring.lastGiveawayId) : null;

                // Stores when the next repetition is published, counting the new frequency from the start of the last one (or keeping the first one, if none has been published yet)
                let nextTimestamp = lastGiveaway && lastGiveaway.startTimestamp ? await client.functions.utils.dateTime.addInterval(lastGiveaway.startTimestamp, result.recurrence.unit, result.recurrence.every) : recurring.nextTimestamp;

                // Skips the repetitions that would have already passed
                while (nextTimestamp <= Date.now()) nextTimestamp = await client.functions.utils.dateTime.addInterval(nextTimestamp, result.recurrence.unit, result.recurrence.every);

                // Warns if it would end before the next repetition
                if (result.recurrence.untilTimestamp > 0 && result.recurrence.untilTimestamp < nextTimestamp) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.untilBeforeNext, { time: `<t:${Math.floor(nextTimestamp / 1000)}:f>` }), locale.statusTitles.failed));

                // Stores the new repetition
                Object.assign(recurring, {
                    frequency: { unit: result.recurrence.unit, every: result.recurrence.every },
                    nextTimestamp: nextTimestamp,
                    repetitionsLimit: result.recurrence.repetitionsLimit,
                    untilTimestamp: result.recurrence.untilTimestamp,
                    winnerCooldown: result.recurrence.winnerCooldown,
                    deletePrevious: result.recurrence.deletePrevious
                });

                // Saves the recurring giveaway
                await recurring.save();

                // Shows the result, with when the next repetition is published
                return await showResult(modalInteraction, 'secondaryCorrect', await client.functions.utils.parseLocale(locale.repeatEdited, { time: `<t:${Math.floor(nextTimestamp / 1000)}:f>` }), locale.statusTitles.done);
            };

            // If the settings of the next repetitions have to be changed
            case 'edit': {

                // Function to generate a text field of a form
                const textField = (customId, label, value, { style = discord.TextInputStyle.Short, required = true, maxLength = 100, description = null } = {}) => {

                    // Generates the field, with its current value
                    const field = new discord.TextInputBuilder().setCustomId(customId).setStyle(style).setRequired(required).setMaxLength(maxLength);

                    // Adds its current value, if it has one
                    if (value) field.setValue(`${value}`);

                    // Generates the label of the field
                    const labelComponent = new discord.LabelBuilder().setLabel(label).setTextInputComponent(field);

                    // Adds its explanation, if it has one
                    if (description) labelComponent.setDescription(description);

                    // Returns the field with its label
                    return labelComponent;
                };

                // Shows the form with the current settings
                await interaction.showModal(new discord.ModalBuilder()
                    .setTitle(locale.editModal.title)
                    .setCustomId(`giveawayRecurringEdit:${interaction.id}`)
                    .addLabelComponents(
                        textField('prize', locale.editModal.prize, recurring.template.prize, { maxLength: 200 }),
                        textField('description', locale.editModal.description, recurring.template.description, { style: discord.TextInputStyle.Paragraph, required: false, maxLength: 1000 }),
                        textField('winners', locale.editModal.winners, recurring.template.winnersCount, { maxLength: 2 }),
                        textField('duration', locale.editModal.duration, client.functions.utils.formatDuration(recurring.template.duration), { maxLength: 20, description: locale.editModal.durationDescription }),
                        textField('claimHours', locale.editModal.claimHours, `${Math.round(recurring.template.claimTime / 3600000)}`, { maxLength: 3, description: locale.editModal.claimHoursDescription })
                    ));

                // Waits for the form to be submitted (10 minutes at most)
                const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `giveawayRecurringEdit:${interaction.id}`, time: 600000 }).catch(() => null);

                // Aborts if it was not submitted
                if (!modalInteraction) return;

                // Stores the written amount of winners and time to claim the prize
                const [winnersText, claimText] = ['winners', 'claimHours'].map(field => modalInteraction.fields.getTextInputValue(field).trim() || '0');

                // Warns if the amount of winners is not valid
                if (!/^\d+$/.test(winnersText) || parseInt(winnersText) < 1 || parseInt(winnersText) > MAX_WINNERS) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidWinners, { maximum: MAX_WINNERS }), locale.statusTitles.failed));

                // Stores the duration in milliseconds
                const duration = await client.functions.giveaways.parseDuration(modalInteraction.fields.getTextInputValue('duration'));

                // Warns if it is not valid, or if it is longer than the time between the repetitions
                if (duration < MIN_DURATION || duration > MAX_DURATION || duration > await client.functions.utils.dateTime.addInterval(Date.now(), recurring.frequency.unit, recurring.frequency.every) - Date.now()) return await modalInteraction.reply(await generateMessage('error', locale.invalidDuration, locale.statusTitles.failed));

                // Warns if the time to claim the prize is not valid
                if (!/^\d+$/.test(claimText) || parseInt(claimText) > MAX_CLAIM_HOURS) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidClaimHours, { maximum: MAX_CLAIM_HOURS }), locale.statusTitles.failed));

                // Stores the new settings
                Object.assign(recurring.template, {
                    prize: modalInteraction.fields.getTextInputValue('prize').trim(),
                    description: modalInteraction.fields.getTextInputValue('description').trim() || undefined,
                    winnersCount: parseInt(winnersText),
                    duration: duration,
                    claimTime: parseInt(claimText) * 3600000
                });

                // Saves the recurring giveaway
                await recurring.save();

                // Shows the result
                return await showResult(modalInteraction, 'secondaryCorrect', locale.edited, locale.statusTitles.done);
            };
        };

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};
