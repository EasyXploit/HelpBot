// Stores how long the private responses to the votes are shown, in milliseconds
const VOTE_RESPONSE_DURATION = 5000;

// Function to handle the buttons of the suggestions (their custom ID is "suggestion:<suggestion ID>:<action>"), which are the voting buttons of their messages and the buttons of the panel to manage them
export default async (interaction) => {

    try {

        // Stores the translations
        const locale = client.locale.handlers.buttons.suggestion;

        // Function to generate a private message
        const generateMessage = async (color, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], flags: discord.MessageFlags.Ephemeral });

        // Function to respond privately with an error message
        const respondError = async text => await interaction.reply(await generateMessage('error', text, locale.statusTitles.failed));

        // Function to delete a private response to a vote after a moment (the response or a follow-up message), so they do not pile up
        const deleteLater = (followUp = null) => setTimeout(() => (followUp ? interaction.deleteReply(followUp) : interaction.deleteReply()).catch(() => null), VOTE_RESPONSE_DURATION);

        // Function to wait for a form to be submitted (5 minutes at most), which returns nothing if it was not
        const awaitModal = async customId => await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === customId, time: 300000 }).catch(error => {

            // Returns nothing if the form was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Stores the ID of the suggestion and the action to perform
        const [, suggestionId, action] = interaction.customId.split(':');

        // If the module is disabled, warns about it
        if (!await client.functions.db.getConfig('system.modules.suggestions')) return await interaction.reply(await generateMessage('information', locale.disabled, locale.statusTitles.unavailable));

        // Looks for the suggestion
        let suggestion = await client.functions.db.getData('suggestion', suggestionId);

        // Stores whether the button is one of the panel to manage the suggestion, whose responses edit the panel instead of sending new messages
        const isPanelButton = action !== 'up' && action !== 'down';

        // Function to generate the button to go back to the panel
        const backButton = () => new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setCustomId(`suggestion:${suggestionId}:panel`).setLabel(locale.back).setEmoji('↩️').setStyle(discord.ButtonStyle.Secondary));

        // Function to show a message in the panel instead of its content, with the button to go back to it (unless the suggestion no longer exists), which receives the interaction that has to edit it
        const showInPanel = async (panelInteraction, color, text, title, { back = true } = {}) => await panelInteraction[panelInteraction.deferred || panelInteraction.replied ? 'editReply' : 'update']({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title) ], components: back ? [backButton()] : [] });

        // If it no longer exists or was removed, warns about it (in the panel, if it is a button of the panel)
        if (!suggestion || suggestion.status === 'removed') return isPanelButton ? await showInPanel(interaction, 'error', locale.notFound, locale.statusTitles.failed, { back: false }) : await respondError(locale.notFound);

        // If it is a vote
        if (action === 'up' || action === 'down') {

            // If the voting is closed, updates the message and warns about it
            if (suggestion.status !== 'pending') {

                // Updates the message of the suggestion
                await interaction.update(await client.functions.suggestions.renderSuggestion(suggestion));

                // Warns that the voting is closed
                const followUp = await interaction.followUp(await generateMessage('information', locale.votingClosed, locale.statusTitles.unavailable));

                // Deletes the warning after a moment
                return deleteLater(followUp);
            };

            // If the member is the author and can not vote its own suggestions
            if (suggestion.authorId === interaction.user.id && !await client.functions.db.getConfig('suggestions.allowSelfVote')) {

                // Warns about it
                await respondError(locale.ownSuggestion);

                // Deletes the warning after a moment
                return deleteLater();
            };

            // Stores whether the member already had this same vote, in which case it is removed
            const removesVote = suggestion.votes[action].includes(interaction.user.id);

            // Removes the previous vote of the member, if it had one
            await client.functions.db.setData('suggestion', suggestionId, { $pull: { 'votes.up': interaction.user.id, 'votes.down': interaction.user.id } });

            // Adds the new vote, unless it was removed
            if (!removesVote) await client.functions.db.setData('suggestion', suggestionId, { $addToSet: { [`votes.${action}`]: interaction.user.id } });

            // Confirms the vote privately
            await interaction.reply(await generateMessage(removesVote ? 'information' : 'secondaryCorrect', removesVote ? locale.voteRemoved : locale.voted[action], locale.statusTitles.voted));

            // Deletes the confirmation after a moment
            deleteLater();

            // Updates the message of the suggestion after a moment, so the votes made at the same time are shown together
            return await client.functions.suggestions.updateMessage(suggestionId);
        };

        // Stores what the member can do with the suggestions
        const { canResolve, canModerate } = await client.functions.suggestions.checkPermissions(interaction.member);

        // Stores the actions that change the status of the suggestions, which need to be able to resolve them
        const resolveActions = ['approve', 'reject', 'implement', 'reopen'];

        // If the member can not perform the action (resolving, moderating, or seeing the panel and the history, which need any of both), warns about it
        if (resolveActions.includes(action) ? !canResolve : action === 'remove' ? !canModerate : !canResolve && !canModerate) return await respondError(locale.notAuthorized);

        // If the member wants to go back to the panel, shows it again
        if (action === 'panel') return await interaction.update({ ...await client.functions.suggestions.renderPanel(suggestion, interaction.member), flags: undefined });

        // If the history of the suggestion has to be shown
        if (action === 'history') {

            // Stores the translations of the history
            const historyLocale = locale.history;

            // Creates an array to store the texts of the entries
            const entries = [];

            // Generates the text of each of the latest 15 entries, from the newest
            for (const entry of [...suggestion.history].reverse().slice(0, 15)) entries.push(`• ${await client.functions.utils.parseLocale(historyLocale.entry, { action: historyLocale.actions[entry.action], member: `<@${entry.memberId}>`, time: `<t:${Math.floor(entry.timestamp / 1000)}:R>` })}${entry.reason ? `\n  ↳ ${client.functions.utils.truncate(entry.reason, 200)}` : ''}${entry.sanction ? `\n  ↳ ${entry.sanction}` : ''}`);

            // Shows the history in the panel, with the button to go back to it
            return await interaction.update({ components: [backButton()], embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`📜 ${historyLocale.title}`)
                .setDescription(`${await client.functions.utils.parseLocale(historyLocale.created, { member: `<@${suggestion.authorId}>`, time: `<t:${Math.floor(suggestion.createdTimestamp / 1000)}:R>` })}\n\n${entries.length > 0 ? entries.join('\n') : `\`${historyLocale.empty}\``}`)
                .setFooter({ text: `ID: ${suggestion.suggestionId}` })
            ] });
        };

        // Stores the status that each action gives to the suggestion
        const newStatuses = { approve: 'approved', reject: 'rejected', implement: 'implemented', reopen: 'pending' };

        // If the status of the suggestion has to be changed
        if (newStatuses[action]) {

            // Stores the new status
            const newStatus = newStatuses[action];

            // If the suggestion already has it, updates the panel and aborts
            if (suggestion.status === newStatus) return await interaction.update({ ...await client.functions.suggestions.renderPanel(suggestion, interaction.member), flags: undefined });

            // Stores the interaction that has to update the panel, and the reason of the change
            let panelInteraction = interaction, reason = null;

            // If it is being rejected, asks for an optional reason
            if (action === 'reject') {

                // Shows the form of the reason, with the predefined reasons to reject the suggestions
                await interaction.showModal(await client.functions.moderation.buildReasonModal({ customId: `suggestionReject:${interaction.id}`, title: locale.rejectModal.title, fieldLabel: locale.rejectModal.fieldTitle, fieldPlaceholder: locale.rejectModal.fieldPlaceholder, templatesPath: 'suggestions.rejectTemplates', optional: true }));

                // Waits for the form to be submitted
                panelInteraction = await awaitModal(`suggestionReject:${interaction.id}`);

                // Aborts if it was not submitted
                if (!panelInteraction) return;

                // Stores the chosen or written reason, if any
                reason = await client.functions.moderation.readModalReason(panelInteraction, 'suggestions.rejectTemplates');

                // Looks for the suggestion again, in case it changed while the reason was being written
                suggestion = await client.functions.db.getData('suggestion', suggestionId);

                // If it no longer exists or was removed, warns about it
                if (!suggestion || suggestion.status === 'removed') return await showInPanel(panelInteraction, 'error', locale.notFound, locale.statusTitles.failed, { back: false });
            };

            // Changes the status
            suggestion.status = newStatus;

            // Stores the reason, which is shown on the suggestion
            suggestion.reason = reason;

            // Stores when it was resolved, or deletes it if it is reopened
            suggestion.resolvedTimestamp = newStatus === 'pending' ? null : Date.now();

            // Records the change
            suggestion.history.push({ action: newStatus === 'pending' ? 'reopened' : newStatus, memberId: interaction.user.id, reason: reason, timestamp: Date.now() });

            // Saves the suggestion
            await suggestion.save();

            // Updates the panel
            await panelInteraction.update({ ...await client.functions.suggestions.renderPanel(suggestion, interaction.member), flags: undefined });

            // Updates the message of the suggestion at once
            await client.functions.suggestions.updateMessage(suggestionId, { immediate: true });

            // Notifies the author, unless the suggestion was reopened
            if (newStatus !== 'pending') await client.functions.suggestions.notifyAuthor(suggestion, newStatus, { moderator: interaction.user, reason: reason });

            // Aborts
            return;
        };

        // If the suggestion has to be removed as inappropriate
        if (action === 'remove') {

            // Stores whether the sanctions can be applied, which requires the manual moderation
            const canSanction = await client.functions.db.getConfig('system.modules.moderation') && await client.functions.db.getConfig('moderation.manualModerationEnabled');

            // Generates the form of the reason, with the predefined reasons of the moderation
            const modal = await client.functions.moderation.buildReasonModal({ customId: `suggestionRemove:${interaction.id}`, title: locale.removeModal.title, fieldLabel: locale.removeModal.fieldTitle, fieldPlaceholder: locale.removeModal.fieldPlaceholder });

            // If the sanctions can be applied
            if (canSanction) {

                // Generates the options of the sanctions, starting with no sanction
                const sanctionOptions = [{ label: locale.removeModal.noSanction, value: 'none', default: true }, { label: locale.removeModal.warn, value: 'warn' }];

                // Adds an option for each duration of the timeouts of the reports
                for (const duration of (await client.functions.db.getConfig('moderation.reports.timeoutDurations') || []).slice(0, 23)) sanctionOptions.push({ label: await client.functions.utils.parseLocale(locale.removeModal.timeout, { duration: client.functions.utils.formatDuration(duration) }), value: `timeout:${duration}` });

                // Adds the selector of the sanction to the form
                modal.addLabelComponents(new discord.LabelBuilder()
                    .setLabel(locale.removeModal.sanctionLabel)
                    .setStringSelectMenuComponent(new discord.StringSelectMenuBuilder()
                        .setCustomId('sanction')
                        .setRequired(true)
                        .addOptions(sanctionOptions)));
            };

            // Shows the form
            await interaction.showModal(modal);

            // Waits for the form to be submitted
            const modalInteraction = await awaitModal(`suggestionRemove:${interaction.id}`);

            // Aborts if it was not submitted
            if (!modalInteraction) return;

            // Acknowledges the form while the suggestion is removed, so the result is shown in the panel
            await modalInteraction.deferUpdate();

            // Stores the chosen or written reason
            const reason = await client.functions.moderation.readModalReason(modalInteraction);

            // Responds with an error if none was given
            if (!reason) return await showInPanel(modalInteraction, 'error', client.locale.lib.moderation.reasons.missingReason, locale.statusTitles.failed);

            // Stores the chosen sanction
            let sanction = 'none';
            try { sanction = modalInteraction.fields.getStringSelectValues('sanction')[0] || 'none'; } catch (error) {};

            // Looks for the suggestion again, in case it changed while the reason was being written
            suggestion = await client.functions.db.getData('suggestion', suggestionId);

            // If it no longer exists or was removed, warns about it
            if (!suggestion || suggestion.status === 'removed') return await showInPanel(modalInteraction, 'error', locale.notFound, locale.statusTitles.failed, { back: false });

            // Stores the text of the applied sanction, if any
            let sanctionText = null;

            // Stores the text of the error of the sanction, if it could not be applied
            let sanctionError = null;

            // If a sanction has to be applied
            if (sanction !== 'none') {

                // Looks for the author
                const author = await client.functions.utils.fetch('member', suggestion.authorId);

                // Stores the duration of the timeout, if it is one
                const duration = sanction.startsWith('timeout:') ? parseInt(sanction.split(':')[1]) : null;

                // Stores whether the member is the owner of the guild or a bot manager, who do not need the permission
                const isManager = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true });

                // Stores the permissions that the member is missing
                const missingPermissions = isManager ? false : await client.functions.utils.missingPermissions(null, interaction.member, ['ModerateMembers']);

                // Stores the error of the hierarchy, if the author is still a member
                const hierarchyError = author ? client.functions.moderation.checkHierarchy(interaction.member, author, { checkBot: true }) : null;

                // Stores why the sanction can not be applied, if it can not
                if (!author) sanctionError = locale.memberNotFound;
                else if (author.user.bot) sanctionError = locale.noBots;
                else if (missingPermissions) sanctionError = await client.functions.utils.parseLocale(locale.missingPermissions, { permissions: missingPermissions.join(', ') });
                else if (hierarchyError) sanctionError = client.locale.handlers.buttons.report[hierarchyError];
                else if (duration && !(await client.functions.db.getConfig('moderation.reports.timeoutDurations') || []).includes(duration)) sanctionError = locale.invalidDuration;

                // If it can be applied
                if (!sanctionError) {

                    try {

                        // If it is a timeout, times out the author
                        if (duration) await client.functions.moderation.timeoutMember(author, { moderator: interaction.user, duration: duration, reason: reason });

                        // Warns the author otherwise (which shows the warning in the panel, until the result replaces it)
                        else await client.functions.moderation.manageWarn(author, reason, 2, interaction.user, null, modalInteraction, interaction.channel);

                        // Stores the text of the sanction
                        sanctionText = duration ? await client.functions.utils.parseLocale(locale.removeModal.timeout, { duration: client.functions.utils.formatDuration(duration) }) : locale.removeModal.warn;

                    } catch (error) {

                        // Logs the error
                        logger.error(error.stack);

                        // Stores the error
                        sanctionError = locale.sanctionFailed;
                    };
                };
            };

            // Marks the suggestion as removed, so the deletion of its message does not delete it from the database (its history is kept)
            suggestion.status = 'removed';

            // Stores the reason
            suggestion.reason = reason;

            // Stores when it was removed
            suggestion.resolvedTimestamp = Date.now();

            // Records the removal
            suggestion.history.push({ action: 'removed', memberId: interaction.user.id, reason: reason, sanction: sanctionText, timestamp: Date.now() });

            // Saves the suggestion
            await suggestion.save();

            // Looks for the channel of its message
            const channel = suggestion.message && suggestion.message.channelId ? await client.functions.utils.fetch('channel', suggestion.message.channelId) : null;

            // Looks for its message
            const message = channel ? await client.functions.utils.fetch('message', suggestion.message.messageId, channel) : null;

            // Deletes the message, if it still exists
            if (message) await message.delete().catch(error => logger.warn(`The message of the suggestion ${suggestion.suggestionId} could not be deleted: ${error.message}`));

            // Notifies the author
            await client.functions.suggestions.notifyAuthor(suggestion, 'removed', { moderator: interaction.user, reason: reason, sanction: sanctionText });

            // Shows the result in the panel, with the sanction applied or the error of the sanction if it could not be applied (without the button to go back, as the suggestion no longer exists)
            return await showInPanel(modalInteraction, sanctionError ? 'warning' : 'secondaryCorrect', sanctionError ? `${locale.removed}. ${sanctionError}` : sanctionText ? `${locale.removed} (${sanctionText})` : locale.removed, locale.statusTitles.removed, { back: false });
        };

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};
