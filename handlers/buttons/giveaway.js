// Function to handle the buttons and selectors of the giveaways (their custom ID is "giveaway:<giveaway ID>:<action>"), which are the button to take part of their messages and the ones of the panel to manage them
export default async (interaction) => {

    try {

        // Stores the translations
        const locale = client.locale.handlers.buttons.giveaway;

        // Function to generate a private message
        const generateMessage = async (color, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the ID of the giveaway and the action to perform
        const [, giveawayId, action] = interaction.customId.split(':');

        // If the module is disabled, warns about it
        if (!await client.functions.db.getConfig('system.modules.giveaways')) return await interaction.reply(await generateMessage('information', locale.disabled, locale.statusTitles.unavailable));

        // Looks for the giveaway
        let giveaway = await client.functions.db.getData('giveaway', giveawayId);

        // If it no longer exists, warns about it
        if (!giveaway) return await interaction.reply(await generateMessage('error', locale.notFound, locale.statusTitles.failed));

        // If the member wants to take part or to leave
        if (action === 'join') {

            // If the giveaway is not running, updates its message and warns about it
            if (giveaway.status !== 'running') {

                // Updates the message of the giveaway
                await interaction.update(await client.functions.giveaways.renderGiveaway(giveaway));

                // Warns that it is not running
                return await interaction.followUp(await generateMessage('information', locale.notRunning, locale.statusTitles.unavailable));
            };

            // If the member already takes part
            if (giveaway.participants.includes(interaction.user.id)) {

                // Removes it from the participants
                await client.functions.db.setData('giveaway', giveawayId, { $pull: { participants: interaction.user.id } });

                // Confirms it privately
                await interaction.reply(await generateMessage('information', locale.left, locale.statusTitles.left));

                // Updates the message of the giveaway after a moment
                return await client.functions.giveaways.updateMessage(giveawayId);
            };

            // If it is a bot, warns that it can not take part
            if (interaction.user.bot) return await interaction.reply(await generateMessage('error', locale.noBots, locale.statusTitles.failed));

            // Stores the requirements that the member does not meet
            const missing = await client.functions.giveaways.checkRequirements(interaction.member, giveaway.requirements);

            // If it does not meet any of them, warns about it with how far it is from them
            if (missing.length > 0) return await interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.notMet}:\n${missing.map(text => `• ${text}`).join('\n')}`, locale.statusTitles.notMet) ], flags: discord.MessageFlags.Ephemeral });

            // Adds it to the participants
            await client.functions.db.setData('giveaway', giveawayId, { $addToSet: { participants: interaction.user.id } });

            // Confirms it privately
            await interaction.reply(await generateMessage('secondaryCorrect', locale.joined, locale.statusTitles.joined));

            // Updates the message of the giveaway after a moment
            return await client.functions.giveaways.updateMessage(giveawayId);
        };

        // If the member can not manage the giveaways, warns about it
        if (!await client.functions.giveaways.checkPermissions(interaction.member)) return await interaction.reply(await generateMessage('error', locale.notAuthorized, locale.statusTitles.failed));

        // Function to show the panel again with a message, which replaces its embed until the member goes back to it
        const showResult = async (color, text, title) => await interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveawayId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });

        // If the member wants to open the panel (or go back to it), shows it
        if (action === 'panel') return await interaction.update({ ...await client.functions.giveaways.renderPanel(giveaway), flags: undefined });

        // Stores the statuses in which each action can be performed
        const allowedStatuses = { changeEnd: ['running'], end: ['running'], cancel: ['running'], reroll: ['ended'], replace: ['ended'] };

        // Aborts if the action does not exist
        if (!allowedStatuses[action]) return;

        // If the giveaway has changed and the action can no longer be performed, updates the panel and warns about it
        if (!allowedStatuses[action].includes(giveaway.status)) {

            // Updates the panel
            await interaction.update({ ...await client.functions.giveaways.renderPanel(giveaway), flags: undefined });

            // Warns that the action can no longer be performed
            return await interaction.followUp(await generateMessage('information', locale.outdated, locale.statusTitles.unavailable));
        };

        // If its end has to be changed
        if (action === 'changeEnd') {

            // Shows the form of the new duration, counted from now
            await interaction.showModal(new discord.ModalBuilder()
                .setTitle(locale.changeEndModal.title)
                .setCustomId(`giveawayChangeEnd:${interaction.id}`)
                .addLabelComponents(new discord.LabelBuilder()
                    .setLabel(locale.changeEndModal.duration)
                    .setDescription(locale.changeEndModal.durationDescription)
                    .setTextInputComponent(new discord.TextInputBuilder().setCustomId('duration').setStyle(discord.TextInputStyle.Short).setPlaceholder(locale.changeEndModal.durationPlaceholder).setMaxLength(20).setRequired(true))));

            // Waits for the form to be submitted (5 minutes at most)
            const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `giveawayChangeEnd:${interaction.id}`, time: 300000 }).catch(() => null);

            // Aborts if it was not submitted
            if (!modalInteraction) return;

            // Stores the written duration
            const durationText = modalInteraction.fields.getTextInputValue('duration').trim();

            // Stores the duration in milliseconds, if it is written correctly (like "1d 12h" or "30m")
            const duration = /^(\d+\s*[smhd]\s*)+$/i.test(durationText) ? await client.functions.utils.magnitudesToMs(durationText.replace(/(\d+)\s*([smhd])/gi, '$1$2 ').trim().split(/\s+/)) : 0;

            // Warns if it is not valid (between a minute and 60 days)
            if (duration < 60000 || duration > 60 * 86400000) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidDuration, { maximum: client.functions.utils.formatDuration(60 * 86400000) }), locale.statusTitles.failed));

            // Looks for the giveaway again, in case it ended while the duration was being written
            giveaway = await client.functions.db.getData('giveaway', giveawayId);

            // Warns if it is no longer running
            if (!giveaway || giveaway.status !== 'running') return await modalInteraction.reply(await generateMessage('information', locale.outdated, locale.statusTitles.unavailable));

            // Stores the new end
            giveaway.endTimestamp = Date.now() + duration;

            // Saves the giveaway
            await giveaway.save();

            // Updates its message at once
            await client.functions.giveaways.updateMessage(giveawayId, { immediate: true });

            // Changes the end of its event of the server, if it has one (ignoring the errors, as it can be already deleted)
            if (giveaway.eventId) await client.baseGuild.scheduledEvents.edit(giveaway.eventId, { scheduledEndTime: new Date(giveaway.endTimestamp) }).catch(error => logger.warn(`The end of the event of the giveaway ${giveawayId} could not be changed: ${error.message}`));

            // Shows the result in the panel, with the new end
            return await modalInteraction.update({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${await client.functions.utils.parseLocale(locale.endChanged, { time: `<t:${Math.floor(giveaway.endTimestamp / 1000)}:R>` })}.`, locale.statusTitles.done) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveawayId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });
        };

        // Acknowledges the interaction while the action is performed, as drawing the winners can take longer than Discord allows to respond
        await interaction.deferUpdate();

        // Looks for the giveaway again, in case it changed in the meantime
        giveaway = await client.functions.db.getData('giveaway', giveawayId);

        // Depending on the action
        switch (action) {

            // If it has to be ended now
            case 'end':

                // Draws its winners
                await client.functions.giveaways.finishGiveaway(giveaway, { moderator: interaction.user });

                // Shows the result
                return await showResult('secondaryCorrect', locale.ended, locale.statusTitles.done);

            // If it has to be cancelled
            case 'cancel':

                // Cancels it
                await client.functions.giveaways.cancelGiveaway(giveaway, { moderator: interaction.user });

                // Shows the result
                return await showResult('secondaryCorrect', locale.cancelled, locale.statusTitles.done);

            // If all the winners have to be drawn again
            case 'reroll': {

                // Draws them again
                const newWinners = await client.functions.giveaways.finishGiveaway(giveaway, { moderator: interaction.user, reroll: true });

                // Shows the result, or that there was nobody to draw
                return newWinners.length > 0 ? await showResult('secondaryCorrect', locale.rerolled, locale.statusTitles.done) : await showResult('warning', locale.noCandidates, locale.statusTitles.failed);
            };

            // If one of the winners has to be replaced
            case 'replace': {

                // Stores the winner to replace
                const replaceId = interaction.values[0];

                // If it is no longer a winner, shows the panel again
                if (!giveaway.winners.includes(replaceId)) return await interaction.editReply({ ...await client.functions.giveaways.renderPanel(giveaway), flags: undefined });

                // Draws another winner in its place
                const newWinners = await client.functions.giveaways.finishGiveaway(giveaway, { moderator: interaction.user, replaceId: replaceId });

                // Shows the result, or that there was nobody else to draw
                return newWinners.length > 0 ? await showResult('secondaryCorrect', locale.replaced, locale.statusTitles.done) : await showResult('warning', locale.noCandidates, locale.statusTitles.failed);
            };
        };

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};
