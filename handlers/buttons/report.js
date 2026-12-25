// Function to handle the buttons and select menus of the reports (their custom ID is "report:<report ID>:<action>")
export default async (interaction) => {

    try {

        // Stores the translations
        const locale = client.locale.handlers.buttons.report;

        // Function to generate a private message
        const generateMessage = async (color, emoji, text, title) => ({ embeds: [ await client.functions.utils.statusEmbed(color, `${text}.`, title, emoji) ], flags: discord.MessageFlags.Ephemeral });

        // Function to respond privately with an error message
        const respondError = async text => await interaction.reply(await generateMessage('error', client.customEmojis.redTick, text, locale.statusTitles.failed));

        // Stores the Id of the report and the action to perform
        const [, reportId, action] = interaction.customId.split(':');

        // If the moderation module or the reports are disabled, warns about it
        if (!await client.functions.db.getConfig('system.modules.moderation') || !await client.functions.db.getConfig('moderation.reports.enabled')) return await interaction.reply(await generateMessage('information', client.customEmojis.grayTick, locale.disabled, locale.statusTitles.unavailable));

        // Stores if the member is the owner of the guild or a bot manager, and if it is allowed to handle the reports
        const isManager = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true });
        const isHandler = isManager || await client.functions.utils.checkAuthorization(interaction.member, { bypassIds: await client.functions.db.getConfig('moderation.reports.handlers') || [] });

        // If the member is not allowed to handle the reports, warns about it
        if (!isHandler) return await respondError(locale.notAuthorized);

        // Looks for the report
        let report = await client.functions.db.getData('report', reportId);

        // If the report no longer exists, warns about it
        if (!report) return await respondError(locale.notFound);

        // Stores the statuses in which each action can be performed
        const openStatuses = ['pending', 'assigned'];
        const allowedStatuses = { assign: ['pending'], unassign: ['assigned'], resolve: openStatuses, dismiss: openStatuses, warn: openStatuses, deleteMessage: openStatuses, timeout: openStatuses, kick: openStatuses, ban: openStatuses, reply: [...openStatuses, 'resolved', 'dismissed'], history: [...openStatuses, 'resolved', 'dismissed'], askInfo: openStatuses };

        // If the action does not exist, aborts
        if (!allowedStatuses[action]) return;

        // If the report has changed and the action can no longer be performed, warns about it and updates the message of the report
        if (!allowedStatuses[action].includes(report.status)) {
            await interaction.update(await client.functions.reports.renderReport(report));
            return await interaction.followUp(await generateMessage('information', client.customEmojis.grayTick, locale.outdated, locale.statusTitles.unavailable));
        };

        // If the history of reports of the member has to be shown
        if (action === 'history') {

            // Stores the Id of the member and the translations of the history
            const userId = report.target.userId;
            const historyLocale = client.locale.lib.reports.history;

            // Obtains the history of reports of the member
            const history = await client.functions.reports.getHistory(userId);

            // Generates the texts of the latest 10 reports
            const entries = [];
            for (const memberReport of history.reports.slice(0, 10)) entries.push(await client.functions.reports.formatHistoryEntry(memberReport));

            // Responds privately with the history
            return await interaction.reply({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`📜 ${historyLocale.title}`)
                .setDescription(`${await client.functions.utils.parseLocale(historyLocale.latestDescription, { member: `<@${userId}>` })}\n\n${entries.length > 0 ? entries.join('\n\n') : `\`${historyLocale.noReports}\``}`)
                .addFields(
                    { name: historyLocale.total, value: history.counts.total.toString(), inline: true },
                    { name: historyLocale.open, value: history.counts.open.toString(), inline: true },
                    { name: historyLocale.resolved, value: history.counts.resolved.toString(), inline: true },
                    { name: historyLocale.dismissed, value: history.counts.dismissed.toString(), inline: true },
                    { name: historyLocale.madeByMember, value: history.madeByUser.toString(), inline: true }
                )
                .setFooter({ text: await client.functions.utils.parseLocale(historyLocale.commandHint, { command: `/${client.locale.handlers.commands.chatCommands.reports.appData.name}` }) })
            ], flags: discord.MessageFlags.Ephemeral });
        };

        // If more information has to be requested to the reporters
        if (action === 'askInfo') {

            // Shows a modal to write the question
            await interaction.showModal(new discord.ModalBuilder()
                .setTitle(locale.askInfoModal.title)
                .setCustomId(`reportAskInfo:${interaction.id}`)
                .addComponents(new discord.ActionRowBuilder().addComponents(
                    new discord.TextInputBuilder()
                        .setCustomId('question')
                        .setLabel(locale.askInfoModal.fieldTitle)
                        .setPlaceholder(locale.askInfoModal.fieldPlaceholder)
                        .setStyle(discord.TextInputStyle.Paragraph)
                        .setMaxLength(1000)
                        .setRequired(true)
                )));

            // Waits for the modal to be submitted (5 minutes at most), and aborts if it was not
            const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `reportAskInfo:${interaction.id}`, time: 300000 }).catch(error => {
                if (error.code === 'InteractionCollectorError') return null;
                throw error;
            });
            if (!modalInteraction) return;

            // Responds privately while the question is sent
            await modalInteraction.deferReply({ flags: discord.MessageFlags.Ephemeral });

            // Looks for the report again, in case it was closed while the question was being written
            report = await client.functions.db.getData('report', reportId);
            if (!report || !openStatuses.includes(report.status)) return await modalInteraction.editReply({ ...await generateMessage('information', client.customEmojis.grayTick, locale.outdated, locale.statusTitles.unavailable), flags: undefined });

            // Stores the question, and generates an Id for the request
            const question = modalInteraction.fields.getTextInputValue('question').trim();
            const requestId = await client.functions.utils.generateSid();

            // Sends the question to the reporters, with a button to answer it
            const notifyLocale = client.locale.lib.reports.notifyReporters;
            const result = await client.functions.reports.notifyReporters(report, {
                title: notifyLocale.infoRequestTitle,
                description: question,
                components: [ new discord.ActionRowBuilder().addComponents(
                    new discord.ButtonBuilder()
                        .setCustomId(`reportInfo:${report.reportId}:${requestId}`)
                        .setLabel(notifyLocale.answerButton)
                        .setEmoji('💬')
                        .setStyle(discord.ButtonStyle.Primary)
                )]
            });

            // Records the request, saves the report and updates its message
            report.infoRequests.push({ requestId: requestId, moderatorId: interaction.user.id, question: question, timestamp: Date.now(), answers: [] });
            await report.save();
            await client.functions.reports.updateCard(report);

            // Responds with the result
            const resultText = `${await client.functions.utils.parseLocale(locale.infoRequested, { count: result.delivered })}${result.notDelivered > 0 ? `. ${await client.functions.utils.parseLocale(locale.replyNotDelivered, { count: result.notDelivered })}` : ''}`;
            return await modalInteraction.editReply({ ...await generateMessage(result.delivered > 0 ? 'secondaryCorrect' : 'warning', result.delivered > 0 ? client.customEmojis.greenTick : client.customEmojis.orangeTick, resultText, result.delivered > 0 ? locale.statusTitles.messageSent : locale.statusTitles.messageNotSent), flags: undefined });
        };

        // If a reply has to be sent to the reporters
        if (action === 'reply') {

            // Stores the interaction to respond to, and the text of the reply
            let replyInteraction = interaction, replyText;

            // If a custom message has to be written
            if (interaction.values[0] === 'custom') {

                // Shows a modal to write it
                await interaction.showModal(new discord.ModalBuilder()
                    .setTitle(locale.replyModal.title)
                    .setCustomId(`reportReply:${interaction.id}`)
                    .addComponents(new discord.ActionRowBuilder().addComponents(
                        new discord.TextInputBuilder()
                            .setCustomId('text')
                            .setLabel(locale.replyModal.fieldTitle)
                            .setPlaceholder(locale.replyModal.fieldPlaceholder)
                            .setStyle(discord.TextInputStyle.Paragraph)
                            .setMaxLength(1500)
                            .setRequired(true)
                    )));

                // Waits for the modal to be submitted (5 minutes at most), and aborts if it was not
                replyInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `reportReply:${interaction.id}`, time: 300000 }).catch(error => {
                    if (error.code === 'InteractionCollectorError') return null;
                    throw error;
                });
                if (!replyInteraction) return;

                // Stores the text of the reply
                replyText = replyInteraction.fields.getTextInputValue('text').trim();

            } else {

                // Stores the text of the selected template, and warns if it no longer exists
                replyText = (await client.functions.db.getConfig('moderation.reports.replyTemplates') || [])[parseInt(interaction.values[0].split(':')[1])];
                if (!replyText) return await respondError(locale.invalidTemplate);
            };

            // Responds privately while the reply is sent
            await replyInteraction.deferReply({ flags: discord.MessageFlags.Ephemeral });

            // Sends the reply to the reporters
            const result = await client.functions.reports.notifyReporters(report, { title: client.locale.lib.reports.notifyReporters.replyTitle, description: replyText });

            // Looks for the report again (in case it changed while the reply was written), records the reply, saves it and updates its message
            report = await client.functions.db.getData('report', reportId);
            report.replies.push({ moderatorId: interaction.user.id, text: replyText, timestamp: Date.now() });
            await report.save();
            await client.functions.reports.updateCard(report);

            // Responds with the result
            const resultText = `${await client.functions.utils.parseLocale(locale.replySent, { count: result.delivered })}${result.notDelivered > 0 ? `. ${await client.functions.utils.parseLocale(locale.replyNotDelivered, { count: result.notDelivered })}` : ''}`;
            return await replyInteraction.editReply({ ...await generateMessage(result.delivered > 0 ? 'secondaryCorrect' : 'warning', result.delivered > 0 ? client.customEmojis.greenTick : client.customEmojis.orangeTick, resultText, result.delivered > 0 ? locale.statusTitles.messageSent : locale.statusTitles.messageNotSent), flags: undefined });
        };

        // If the action is a sanction
        if (['warn', 'deleteMessage', 'timeout', 'kick', 'ban'].includes(action)) {

            // If the sanction is not enabled, warns about it
            if (!(await client.functions.db.getConfig('moderation.reports.quickActions') || []).includes(action)) return await respondError(locale.actionDisabled);

            // Stores the permissions needed for each sanction
            const neededPermissions = { warn: 'ModerateMembers', deleteMessage: 'ManageMessages', timeout: 'ModerateMembers', kick: 'KickMembers', ban: 'BanMembers' };

            // Stores the channel of the reported message, or the one in which the first report was made
            const relatedChannel = await client.functions.utils.fetch('channel', report.message && report.message.channelId ? report.message.channelId : report.reports[0].channelId) || interaction.channel;

            // If the member does not have the permission of the sanction (unless it is the owner of the guild or a bot manager), warns about it
            const missingMemberPermissions = isManager ? false : await client.functions.utils.missingPermissions(action === 'deleteMessage' ? relatedChannel : null, interaction.member, [neededPermissions[action]]);
            if (missingMemberPermissions) return await respondError(await client.functions.utils.parseLocale(locale.missingPermissions, { permissions: missingMemberPermissions.join(', ') }));

            // If the bot does not have the permission of the sanction, warns about it
            const missingBotPermissions = await client.functions.utils.missingPermissions(action === 'deleteMessage' ? relatedChannel : null, client.baseGuild.members.me, [neededPermissions[action]]);
            if (missingBotPermissions) return await respondError(await client.functions.utils.parseLocale(locale.botMissingPermissions, { permissions: missingBotPermissions.join(', ') }));

            // Looks for the reported member (and the user, as only it is needed to ban)
            const targetMember = await client.functions.utils.fetch('member', report.target.userId);
            const targetUser = targetMember ? targetMember.user : await client.users.fetch(report.target.userId).catch(() => null);

            // If it is a member, checks that the moderator is above it in the hierarchy (and the bot too, unless only a message has to be deleted, which does not depend on it), so a moderator can not sanction another one of the same or a higher rank
            const hierarchyError = targetMember ? client.functions.moderation.checkHierarchy(interaction.member, targetMember, { checkBot: action !== 'deleteMessage' }) : null;
            if (hierarchyError) return await respondError(locale[hierarchyError]);

            // If the message has to be deleted
            if (action === 'deleteMessage') {

                // Looks for the message, and warns if it no longer exists
                const reportedMessage = await client.functions.utils.fetch('message', report.message.id, relatedChannel);
                if (!reportedMessage) return await respondError(locale.messageNotFound);

                // Deletes the message
                await reportedMessage.delete();

                // Records the sanction, saves the report and updates its message
                report.actions.push({ type: action, moderatorId: interaction.user.id, timestamp: Date.now() });
                await report.save();
                return await interaction.update(await client.functions.reports.renderReport(report));
            };

            // If the member is needed and it is no longer in the guild (or the user no longer exists), warns about it
            if ((action !== 'ban' && !targetMember) || !targetUser) return await respondError(locale.memberNotFound);

            // If it is a bot and it has to be warned, warns that it can not be done
            if (action === 'warn' && targetUser.bot) return await respondError(locale.noBots);

            // If the member has to be timed out, checks that the selected duration is one of the configured ones
            const duration = action === 'timeout' ? parseInt(interaction.values[0]) : null;
            if (action === 'timeout' && !(await client.functions.db.getConfig('moderation.reports.timeoutDurations') || []).includes(duration)) return await respondError(locale.invalidDuration);

            // Generates the form of the reason of the sanction, with the predefined reasons, and the reason of the first report as the other reason by default
            const reasonModal = await client.functions.moderation.buildReasonModal({ customId: `reportSanction:${interaction.id}`, title: locale.reasonModal.title, fieldLabel: locale.reasonModal.fieldTitle, fieldPlaceholder: locale.reasonModal.fieldPlaceholder, defaultText: report.reports[0].reason });

            // Shows the modal
            await interaction.showModal(reasonModal);

            // Waits for the modal to be submitted (5 minutes at most)
            const modalInteraction = await interaction.awaitModalSubmit({ filter: modalSubmit => modalSubmit.customId === `reportSanction:${interaction.id}`, time: 300000 }).catch(error => {
                if (error.code === 'InteractionCollectorError') return null;
                throw error;
            });

            // Aborts if the modal was not submitted
            if (!modalInteraction) return;

            // Responds privately while the sanction is applied
            await modalInteraction.deferReply({ flags: discord.MessageFlags.Ephemeral });

            // Stores the chosen or written reason, and responds with an error if none was given
            const reason = await client.functions.moderation.readModalReason(modalInteraction);
            if (!reason) return await modalInteraction.editReply({ ...await generateMessage('error', client.customEmojis.redTick, client.locale.lib.moderation.reasons.missingReason, locale.statusTitles.failed), flags: undefined });

            // Looks for the report again, in case it was closed while the reason was being written
            report = await client.functions.db.getData('report', reportId);
            if (!report || !openStatuses.includes(report.status)) return await modalInteraction.editReply({ ...await generateMessage('information', client.customEmojis.grayTick, locale.outdated, locale.statusTitles.unavailable), flags: undefined });

            try {

                // Applies the sanction
                switch (action) {

                    // Warns the member (which also responds with a confirmation)
                    case 'warn':
                        await client.functions.moderation.manageWarn(targetMember, reason, 2, interaction.user, null, modalInteraction, relatedChannel);
                        break;

                    // Times out the member
                    case 'timeout':
                        await client.functions.moderation.timeoutMember(targetMember, { moderator: interaction.user, duration: duration, reason: reason });
                        break;

                    // Kicks the member
                    case 'kick':
                        await client.functions.moderation.kickMember(targetMember, { moderator: interaction.user, reason: reason });
                        break;

                    // Bans the user
                    case 'ban':
                        await client.functions.moderation.banUser(targetUser, { moderator: interaction.user, reason: reason });
                        break;
                };

            } catch (error) {

                // Logs the error, responds with an error message and aborts
                logger.error(error.stack);
                return await modalInteraction.editReply({ ...await generateMessage('error', client.customEmojis.redTick, locale.sanctionFailed, locale.statusTitles.failed), flags: undefined });
            };

            // Records the sanction, saves the report and updates its message
            report.actions.push({ type: action, moderatorId: interaction.user.id, reason: reason, duration: duration, timestamp: Date.now() });
            await report.save();
            await client.functions.reports.updateCard(report);

            // Responds with a confirmation (the warns respond by themselves)
            if (action !== 'warn') await modalInteraction.editReply({ ...await generateMessage('secondaryCorrect', client.customEmojis.greenTick, locale.sanctionApplied[action], locale.statusTitles.sanctionApplied), flags: undefined });
            return;
        };

        // Depending on the action
        switch (action) {

            // If the member wants to handle the report, assigns it to the member
            case 'assign':
                report.status = 'assigned';
                report.assigneeId = interaction.user.id;
                break;

            // If the member wants to stop handling the report
            case 'unassign':

                // Only the member to whom it is assigned (or the owner of the guild and the bot managers) can unassign it
                if (report.assigneeId !== interaction.user.id && !isManager) return await respondError(locale.notAssignee);

                // Unassigns the report
                report.status = 'pending';
                report.assigneeId = null;
                break;

            // If the member wants to resolve or dismiss the report, closes it
            case 'resolve':
            case 'dismiss':
                report.status = action === 'resolve' ? 'resolved' : 'dismissed';
                report.closedById = interaction.user.id;
                report.closedTimestamp = Date.now();
                break;
        };

        // Saves the report
        await report.save();

        // Updates the message of the report
        await interaction.update(await client.functions.reports.renderReport(report));

        // If the report has been closed and the reporters have to be notified
        if (['resolve', 'dismiss'].includes(action) && await client.functions.db.getConfig('moderation.reports.notifyReporters')) {

            // Stores the translations of the notifications
            const notifyLocale = client.locale.lib.reports.notifyReporters;

            // Generates the list of the sanctions applied, if any
            const sanctions = [];
            for (const sanction of report.actions) sanctions.push(await client.functions.utils.parseLocale(notifyLocale.sanctionNames[sanction.type], { duration: sanction.duration ? client.functions.utils.formatDuration(sanction.duration) : '' }));

            // Notifies the reporters
            await client.functions.reports.notifyReporters(report, {
                title: notifyLocale.reviewedTitle,
                description: action === 'resolve' ? notifyLocale.resolvedDescription : notifyLocale.dismissedDescription,
                fields: sanctions.length > 0 ? [{ name: notifyLocale.measuresTaken, value: client.functions.utils.truncate([...new Set(sanctions)].map(sanction => `• ${sanction}`).join('\n'), 1024), inline: false }] : []
            });
        };

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};
