// Stores the maximum amount of winners of a giveaway
const MAX_WINNERS = 20;

// Stores the maximum time to claim a prize, in hours
const MAX_CLAIM_HOURS = 720;

// Function to handle the buttons and selectors of the giveaways (their custom ID is "giveaway:<giveaway ID>:<action>"), which are the buttons to take part and to claim the prize (also in the private messages of the winners) and the ones of the panel to manage them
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

            // If it is in the blacklist of the giveaways, warns that it can not take part (without saying why)
            if (await client.functions.giveaways.isBlacklisted(interaction.member)) return await interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${client.locale.lib.giveaways.checkRequirements.blacklisted}.`, locale.statusTitles.notMet) ], flags: discord.MessageFlags.Ephemeral });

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

        // If a winner wants to claim the prize
        if (action === 'claim') {

            // Stores the claim of the member
            const claim = giveaway.claims.find(entry => entry.userId === interaction.user.id);

            // If the member is not a winner, warns about it (or that it lost the prize, by not claiming it in time or by leaving the server)
            if (!claim) return await interaction.reply(await generateMessage('information', giveaway.forfeited.includes(interaction.user.id) ? locale.claimLost : locale.notWinner, locale.statusTitles.unavailable));

            // If it has already claimed the prize, warns about it
            if (claim.claimedTimestamp) return await interaction.reply(await generateMessage('information', locale.alreadyClaimed, locale.statusTitles.unavailable));

            // If the time to claim it is over, warns about it
            if (claim.deadline <= Date.now()) return await interaction.reply(await generateMessage('information', locale.claimExpired, locale.statusTitles.unavailable));

            // If the member is no longer in the server
            if (!await client.functions.utils.fetch('member', interaction.user.id)) {

                // Warns that it has lost the prize
                await interaction.reply(await generateMessage('error', locale.notInServer, locale.statusTitles.unavailable));

                // Takes the prize from it, drawing another winner in its place
                return await client.functions.giveaways.forfeitPrize(giveaway, interaction.user.id, 'left');
            };

            // Stores when it was claimed
            claim.claimedTimestamp = Date.now();

            // Saves the giveaway
            await giveaway.save();

            // Confirms it privately
            await interaction.reply(await generateMessage('secondaryCorrect', await client.functions.utils.parseLocale(locale.claimed, { prize: giveaway.prize }), locale.statusTitles.claimed));

            // Updates the message of the giveaway at once
            await client.functions.giveaways.updateMessage(giveawayId, { immediate: true });

            // Removes the button to claim it from the private message that notified the winner, keeping the one to go to the giveaway
            for (const notice of giveaway.winnerNotices.filter(entry => entry.userId === interaction.user.id)) await client.channels.fetch(notice.channelId).then(channel => channel.messages.fetch(notice.messageId)).then(message => message.edit({ components: message.components.map(row => discord.ActionRowBuilder.from(row).setComponents(row.components.filter(component => component.customId !== `giveaway:${giveawayId}:claim`).map(component => discord.ButtonBuilder.from(component)))).filter(row => row.components.length > 0) })).catch(() => null);

            // Notifies who has to deliver the prize, storing the notices that could not be sent
            const warnings = await client.functions.giveaways.notifyDelivery(giveaway, interaction.user.id);

            // Records it, warning about the notices that could not be sent, if any
            await client.functions.giveaways.logEvent(giveaway, 'claimed', { moderator: interaction.user, warning: warnings.length > 0 ? warnings.join('\n') : null });

            // Deletes the messages of the giveaway, if they were waiting for the prizes to be claimed and they can already be deleted
            if (giveaway.deleteWhenClaimed) await client.functions.giveaways.deleteMessages(giveaway);

            // Exits the function
            return;
        };

        // If the prize of a winner has to be marked as delivered (from its notice, in the channel of the staff or in a private message)
        if (action === 'deliver') {

            // Stores the winner whose prize is delivered
            const winnerId = interaction.customId.split(':')[3];

            // Looks for the member who marks it, as the notices can be in private messages
            const member = interaction.member || await client.functions.utils.fetch('member', interaction.user.id);

            // Stores who is notified to deliver the prizes of the giveaway
            const delivery = giveaway.delivery || {};

            // Stores whether the member was notified to deliver it (by private message, or by a mention of it or of one of its roles), or it can manage the giveaways
            const allowed = member && ((delivery.dmUserIds || []).includes(member.id) || (delivery.mentions || []).some(id => id === member.id || member.roles.cache.has(id)) || await client.functions.giveaways.checkPermissions(member));

            // If it can not mark it, warns about it
            if (!allowed) return await interaction.reply(await generateMessage('error', locale.notAuthorizedDelivery, locale.statusTitles.failed));

            // Acknowledges the button while the notices are updated
            await interaction.deferUpdate();

            // Marks the prize as delivered, or warns if it had already been delivered (or it no longer has to be)
            if (!await client.functions.giveaways.markDelivered(giveaway, winnerId, member)) await interaction.followUp(await generateMessage('information', locale.alreadyDelivered, locale.statusTitles.unavailable));

            // Exits the function
            return;
        };

        // If the member can not manage the giveaways, warns about it
        if (!interaction.member || !await client.functions.giveaways.checkPermissions(interaction.member)) return await interaction.reply(await generateMessage('error', locale.notAuthorized, locale.statusTitles.failed));

        // Function to show the panel again with a message, which replaces its embed until the member goes back to it
        const showResult = async (color, text, title) => await interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveawayId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });

        // If the member wants to open the panel (or go back to it), shows it
        if (action === 'panel') return await interaction.update({ ...await client.functions.giveaways.renderPanel(giveaway), flags: undefined });

        // Stores the statuses in which each action can be performed
        const allowedStatuses = { start: ['scheduled'], changeEnd: ['running'], end: ['running'], cancel: ['scheduled', 'running'], reroll: ['ended'], replace: ['ended'], editDetails: ['scheduled', 'running'], editMinimums: ['scheduled', 'running'], editActivity: ['scheduled', 'running'], editRoles: ['scheduled', 'running'], editSchedule: ['scheduled'], editDelivery: ['scheduled', 'running', 'ended'], toggleEvent: ['scheduled', 'running'] };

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

            // Stores the duration in milliseconds, if it is written correctly (like "1d 12h" or "30m")
            const duration = await client.functions.giveaways.parseDuration(modalInteraction.fields.getTextInputValue('duration'));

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

            // Updates its message and its event of the server, and records the change
            await client.functions.giveaways.syncEdit(giveaway, { moderator: interaction.user });

            // Shows the result in the panel, with the new end
            return await modalInteraction.update({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${await client.functions.utils.parseLocale(locale.endChanged, { time: `<t:${Math.floor(giveaway.endTimestamp / 1000)}:R>` })}.`, locale.statusTitles.done) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveawayId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });
        };

        // Stores the forms of the actions that change the giveaway
        const forms = { editDetails: true, editMinimums: true, editActivity: true, editRoles: true, editSchedule: true, editDelivery: true };

        // If the giveaway has to be changed with a form
        if (forms[action]) {

            // Stores the custom ID of the form
            const formId = `giveawayEdit:${interaction.id}`;

            // Declares the form
            let modal;

            // Depending on the action, generates the form with the current values
            switch (action) {

                // If its prize, its description, its amount of winners, its time to claim the prize or the way to announce the winners have to be changed
                case 'editDetails': {

                    // Function to generate a text field with its label and its current value
                    const textField = (fieldId, label, value, { style = discord.TextInputStyle.Short, required = true, maxLength = 100, description = null } = {}) => {

                        // Generates the field
                        const field = new discord.TextInputBuilder().setCustomId(fieldId).setStyle(style).setRequired(required).setMaxLength(maxLength);

                        // Adds its current value, if it has one
                        if (value) field.setValue(`${value}`);

                        // Generates the label of the field
                        const labelComponent = new discord.LabelBuilder().setLabel(label).setTextInputComponent(field);

                        // Adds its explanation, if it has one
                        if (description) labelComponent.setDescription(description);

                        // Returns the field with its label
                        return labelComponent;
                    };

                    // Generates the form
                    modal = new discord.ModalBuilder().setTitle(locale.detailsModal.title).setCustomId(formId).addLabelComponents(
                        textField('prize', locale.detailsModal.prize, giveaway.prize, { maxLength: 200 }),
                        textField('description', locale.detailsModal.description, giveaway.description, { style: discord.TextInputStyle.Paragraph, required: false, maxLength: 1000 }),
                        textField('winners', locale.detailsModal.winners, giveaway.winnersCount, { maxLength: 2 }),
                        textField('claimHours', locale.detailsModal.claimHours, `${Math.round(giveaway.claimTime / 3600000)}`, { maxLength: 3, description: locale.detailsModal.claimHoursDescription }),
                        new discord.LabelBuilder().setLabel(locale.detailsModal.announceMode).setStringSelectMenuComponent(new discord.StringSelectMenuBuilder().setCustomId('announceMode').addOptions(['reply', 'edit'].map(mode => ({ label: locale.detailsModal.announceModes[mode], value: mode, default: mode === giveaway.announceMode }))))
                    );

                    // Exits the switch
                    break;
                };

                // If its minimum requirements have to be changed
                case 'editMinimums':

                    // Generates the form
                    modal = await client.functions.giveaways.buildMinimumsModal(formId, giveaway.requirements);

                    // Exits the switch
                    break;

                // If its minimum activity has to be changed
                case 'editActivity':

                    // Generates the form
                    modal = await client.functions.giveaways.buildActivityModal(formId, giveaway.requirements);

                    // Exits the switch
                    break;

                // If its required roles, or the members and roles that can not take part, have to be changed
                case 'editRoles':

                    // Generates the form, with a selector for the required roles and another one for the excluded members and roles
                    modal = new discord.ModalBuilder().setTitle(locale.rolesModal.title).setCustomId(formId).addLabelComponents(
                        new discord.LabelBuilder().setLabel(locale.rolesModal.requiredRoles).setDescription(locale.rolesModal.requiredRolesDescription).setRoleSelectMenuComponent(new discord.RoleSelectMenuBuilder().setCustomId('requiredRoles').setRequired(false).setMinValues(0).setMaxValues(10).setDefaultRoles(giveaway.requirements.requiredRoles)),
                        new discord.LabelBuilder().setLabel(locale.rolesModal.excluded).setDescription(locale.rolesModal.excludedDescription).setMentionableSelectMenuComponent(new discord.MentionableSelectMenuBuilder().setCustomId('excluded').setRequired(false).setMinValues(0).setMaxValues(10).setDefaultValues([...giveaway.requirements.excludedRoles.map(roleId => ({ id: roleId, type: discord.SelectMenuDefaultValueType.Role })), ...(giveaway.requirements.excludedUsers || []).map(userId => ({ id: userId, type: discord.SelectMenuDefaultValueType.User }))].slice(0, 10)))
                    );

                    // Exits the switch
                    break;

                // If who is notified to deliver its prizes has to be changed
                case 'editDelivery':

                    // Generates the form
                    modal = await client.functions.giveaways.buildDeliveryModal(formId, giveaway.delivery);

                    // Exits the switch
                    break;

                // If its start, its duration or its channel have to be changed
                case 'editSchedule':

                    // Generates the form
                    modal = await client.functions.giveaways.buildStartModal(formId, { startTimestamp: giveaway.startTimestamp, duration: giveaway.duration, channelId: giveaway.channelId });

                    // Exits the switch
                    break;
            };

            // Shows the form
            await interaction.showModal(modal);

            // Waits for the form to be submitted (5 minutes at most)
            const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === formId, time: 300000 }).catch(() => null);

            // Aborts if it was not submitted
            if (!modalInteraction) return;

            // Looks for the giveaway again, in case it changed while the form was being filled
            giveaway = await client.functions.db.getData('giveaway', giveawayId);

            // Warns if the action can no longer be performed
            if (!giveaway || !allowedStatuses[action].includes(giveaway.status)) return await modalInteraction.reply(await generateMessage('information', locale.outdated, locale.statusTitles.unavailable));

            // Depending on the action, reads the form and stores the changes
            switch (action) {

                // If its details have to be changed
                case 'editDetails': {

                    // Stores the written amount of winners and time to claim the prize
                    const [winnersText, claimText] = ['winners', 'claimHours'].map(field => modalInteraction.fields.getTextInputValue(field).trim() || '0');

                    // Warns if the amount of winners is not valid
                    if (!/^\d+$/.test(winnersText) || parseInt(winnersText) < 1 || parseInt(winnersText) > MAX_WINNERS) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidWinners, { maximum: MAX_WINNERS }), locale.statusTitles.failed));

                    // Warns if the time to claim the prize is not valid
                    if (!/^\d+$/.test(claimText) || parseInt(claimText) > MAX_CLAIM_HOURS) return await modalInteraction.reply(await generateMessage('error', await client.functions.utils.parseLocale(locale.invalidClaimHours, { maximum: MAX_CLAIM_HOURS }), locale.statusTitles.failed));

                    // Stores the new details
                    Object.assign(giveaway, {
                        prize: modalInteraction.fields.getTextInputValue('prize').trim(),
                        description: modalInteraction.fields.getTextInputValue('description').trim() || undefined,
                        winnersCount: parseInt(winnersText),
                        claimTime: parseInt(claimText) * 3600000,
                        announceMode: modalInteraction.fields.getStringSelectValues('announceMode')[0] || giveaway.announceMode
                    });

                    // Exits the switch
                    break;
                };

                // If its minimums have to be changed
                case 'editMinimums': {

                    // Reads the minimums
                    const result = await client.functions.giveaways.readMinimumsModal(modalInteraction);

                    // Warns if they are not valid
                    if (result.error) return await modalInteraction.reply(await generateMessage('error', result.error, locale.statusTitles.failed));

                    // Stores them
                    giveaway.requirements = { ...giveaway.requirements.toObject(), ...result.minimums };

                    // Exits the switch
                    break;
                };

                // If its activity has to be changed
                case 'editActivity': {

                    // Reads the activity
                    const result = await client.functions.giveaways.readActivityModal(modalInteraction);

                    // Warns if it is not valid
                    if (result.error) return await modalInteraction.reply(await generateMessage('error', result.error, locale.statusTitles.failed));

                    // Stores it
                    giveaway.requirements = { ...giveaway.requirements.toObject(), ...result.activity };

                    // Exits the switch
                    break;
                };

                // If its roles have to be changed
                case 'editRoles': {

                    // Stores the chosen members and roles that can not take part
                    const excluded = modalInteraction.fields.getSelectedMentionables('excluded');

                    // Stores the chosen roles, members and excluded roles
                    giveaway.requirements = { ...giveaway.requirements.toObject(), requiredRoles: [...(modalInteraction.fields.getSelectedRoles('requiredRoles') || new Map()).keys()], excludedRoles: excluded ? [...excluded.roles.keys()] : [], excludedUsers: excluded ? [...excluded.users.keys()] : [] };

                    // Exits the switch
                    break;
                };

                // If who is notified to deliver its prizes has to be changed
                case 'editDelivery':

                    // Stores who is notified (the next notices are sent to them)
                    giveaway.delivery = await client.functions.giveaways.readDeliveryModal(modalInteraction);

                    // Exits the switch
                    break;

                // If its start, its duration or its channel have to be changed
                case 'editSchedule': {

                    // Reads the start, the duration and the channel
                    const result = await client.functions.giveaways.readStartModal(modalInteraction, { editing: true });

                    // Warns if they are not valid
                    if (result.error) return await modalInteraction.reply(await generateMessage('error', result.error, locale.statusTitles.failed));

                    // Looks for the chosen channel
                    const channel = result.channelId ? await client.functions.utils.fetch('channel', result.channelId) : null;

                    // Warns if a channel was chosen and the bot can not send messages in it
                    if (result.channelId && (!channel || await client.functions.utils.missingPermissions(channel, client.baseGuild.members.me, ['ViewChannel', 'SendMessages', 'EmbedLinks']))) return await modalInteraction.reply(await generateMessage('error', locale.channelPermissions, locale.statusTitles.failed));

                    // Stores the new start, duration, end and channel
                    Object.assign(giveaway, { startTimestamp: result.startTimestamp, duration: result.duration, endTimestamp: result.startTimestamp + result.duration, channelId: result.channelId || giveaway.channelId });

                    // Exits the switch
                    break;
                };
            };

            // Acknowledges the form while the changes are applied, as checking the participants can take longer than Discord allows to respond
            await modalInteraction.deferUpdate();

            // Saves the giveaway
            await giveaway.save();

            // Removes the participants who no longer meet the requirements, if they have changed and it is running
            const removedCount = ['editMinimums', 'editActivity', 'editRoles'].includes(action) && giveaway.status === 'running' ? await client.functions.giveaways.removeUnqualified(giveaway) : 0;

            // Updates its message and its event of the server, and records the change
            await client.functions.giveaways.syncEdit(giveaway, { moderator: interaction.user });

            // Shows the result in the panel (with the participants removed, if any), with a button to go back to it
            return await modalInteraction.editReply({ embeds: [ await client.functions.utils.statusEmbed('secondaryCorrect', `${removedCount > 0 ? await client.functions.utils.parseLocale(locale.editedRemoved, { count: removedCount }) : locale.edited}.`, locale.statusTitles.done) ], components: [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveawayId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary)) ] });
        };

        // Acknowledges the interaction while the action is performed, as drawing the winners can take longer than Discord allows to respond
        await interaction.deferUpdate();

        // Looks for the giveaway again, in case it changed in the meantime
        giveaway = await client.functions.db.getData('giveaway', giveawayId);

        // Depending on the action
        switch (action) {

            // If it has to be switched whether it is shown as an event of the server
            case 'toggleEvent': {

                // Switches it
                giveaway.createEvent = !giveaway.createEvent;

                // Stores whether the event could be created, if it has to be created now, and whether it has been ended
                let eventCreated = true, eventEnded = false;

                // If it is running, creates its event now if it has to be shown, or ends it otherwise
                if (giveaway.status === 'running') {

                    // Creates the event, if it has to be shown and it does not have one
                    if (giveaway.createEvent && !giveaway.eventId) eventCreated = await client.functions.giveaways.createEvent(giveaway, `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}`);

                    // Ends the event, if it does not have to be shown and it has one
                    if (!giveaway.createEvent && giveaway.eventId) {

                        // Ends it
                        await client.functions.giveaways.closeEvent(giveaway);

                        // Marks that it has been ended, so it is forgotten
                        eventEnded = true;
                    };
                };

                // Keeps it without event, if it could not be created
                if (!eventCreated) giveaway.createEvent = false;

                // Saves whether it is shown as an event (without overwriting the event that has just been created, which is stored by its function), and forgets the event if it has been ended
                await client.functions.db.setData('giveaway', giveawayId, eventEnded ? { $set: { createEvent: giveaway.createEvent }, $unset: { eventId: '' } } : { $set: { createEvent: giveaway.createEvent } });

                // Records the change
                await client.functions.giveaways.logEvent(giveaway, 'edited', { moderator: interaction.user });

                // Shows the result, or that the event could not be created
                return eventCreated ? await showResult('secondaryCorrect', giveaway.createEvent ? locale.eventEnabled : locale.eventDisabled, locale.statusTitles.done) : await showResult('warning', locale.eventFailed, locale.statusTitles.failed);
            };

            // If it has to be published now
            case 'start': {

                // Publishes it
                const result = await client.functions.giveaways.publishGiveaway(giveaway, { moderator: interaction.user });

                // Shows the result, or that it could not be published (as its channel is no longer available)
                return result ? await showResult(result.eventCreated ? 'secondaryCorrect' : 'warning', `${await client.functions.utils.parseLocale(locale.started, { url: result.message.url })}${result.eventCreated ? '' : `.\n${locale.eventFailed}`}`, locale.statusTitles.done) : await showResult('error', locale.channelUnavailable, locale.statusTitles.failed);
            };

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
