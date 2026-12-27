// Function to manage the reports made by the members
export default async (interaction, modalInteraction, reportReason, reportedMember) => {

    // Stores the interaction to respond to
    const target = modalInteraction ? modalInteraction : interaction;

    // Function to respond to it, editing the reply if it was already acknowledged
    const respond = payload => target.deferred ? target.editReply({ ...payload, flags: undefined }) : target.reply(payload);

    // Stores the translations
    const locale = client.locale.lib.reports.sendReport;

    // Function to respond with a confirmation or an error message
    const respondResult = async delivered => await respond({ embeds: [ await client.functions.utils.statusEmbed(delivered ? 'secondaryCorrect' : 'error', `${delivered ? locale.correct : locale.temporaryError}.`, delivered ? locale.statusTitles.done : locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

    try {

        // Stores the reported message, if any
        const reportedMessage = interaction.isMessageContextMenuCommand() ? interaction.targetMessage : null;

        // Stores its suggestion, if it is the message of a suggestion published by the bot, so its text is kept in the report
        const reportedSuggestion = reportedMessage && reportedMessage.author.id === client.user.id ? await client.functions.suggestions.getByMessage(reportedMessage.id) : null;

        // Checks if the member can make the report (in case something changed while the reason was being written)
        const blockedReply = await client.functions.reports.checkReport(interaction.member, { targetUserId: reportedMember ? reportedMember.id : null, messageId: reportedMessage ? reportedMessage.id : null });

        // Responds with the reason if not
        if (blockedReply) return await respond(blockedReply);

        // Generates the entry of this report
        const entry = { reporterId: interaction.user.id, reason: reportReason, channelId: interaction.channelId, timestamp: Date.now() };

        // If a message was reported
        if (reportedMessage) {

            // Looks for the open reports of the same message
            const openReports = await client.functions.db.getData('report', null, { 'message.id': reportedMessage.id, status: { $in: ['pending', 'assigned'] } });

            // Stores the first one, if any
            const existingReport = openReports && openReports.length > 0 ? openReports[0] : null;

            // If there is one, adds this report to it
            if (existingReport) {

                // Adds the entry to the report
                existingReport.reports.push(entry);

                // Saves it
                await existingReport.save();

                // Updates the message of the report, and responds with the result
                await respondResult(await client.functions.reports.updateCard(existingReport));

                // Applies the automatic moderation, if needed
                return await client.functions.reports.autoModerate(existingReport);
            };
        };

        // Stores the attachments of the reported message
        const attachments = reportedMessage ? Array.from(reportedMessage.attachments.values()) : [];

        // Declares the files to attach to the report
        const files = [];

        // Declares the attachments that they belong to
        const preservedAttachmentIds = [];

        // Declares their size
        let filesSize = 0;

        // Stores the upload limit of the guild
        const uploadLimit = (interaction.guild.premiumTier === discord.GuildPremiumTier.Tier3 ? 100 : interaction.guild.premiumTier === discord.GuildPremiumTier.Tier2 ? 50 : 10) * 1024 * 1024;

        // Downloads the attachments that fit in the upload limit (up to 9, leaving room for the file with the full message), so they are kept in the report even if the message is deleted
        for (const attachment of attachments.slice(0, 9)) {

            // Omits the file if it does not fit in the limit
            if (filesSize + attachment.size > uploadLimit) continue;

            try {

                // Downloads the file
                const response = await fetch(attachment.url);

                // Throws an error if it could not be downloaded
                if (!response.ok) throw new Error(`HTTP ${response.status}`);

                // Stores the file
                files.push(new discord.AttachmentBuilder(Buffer.from(await response.arrayBuffer()), { name: attachment.name, description: attachment.description || undefined }));

                // Stores the attachment that it belongs to
                preservedAttachmentIds.push(attachment.id);

                // Adds its size
                filesSize += attachment.size;

            } catch (error) {

                // Warns through the console, as the report will only have the link to the file
                logger.warn(`The attachment ${attachment.name} of the reported message ${reportedMessage.id} could not be downloaded: ${error.message}`);
            };
        };

        // Creates the new report in the database
        const report = await client.functions.db.genData('report', {
            reportId: await client.functions.utils.generateSid(),
            status: 'pending',
            target: reportedMember ? {
                userId: reportedMember.id,
                joinedTimestamp: reportedMember.joinedTimestamp || null,
                voiceChannelId: reportedMember.voice && reportedMember.voice.channelId ? reportedMember.voice.channelId : null
            } : {},
            message: reportedMessage ? {
                id: reportedMessage.id,
                channelId: reportedMessage.channelId,
                url: reportedMessage.url,
                content: reportedSuggestion ? reportedSuggestion.content : reportedMessage.content,
                attachments: attachments.map(attachment => ({ name: attachment.name, url: attachment.url, contentType: attachment.contentType, size: attachment.size, preserved: preservedAttachmentIds.includes(attachment.id) }))
            } : {},
            reports: [entry],
            createdTimestamp: Date.now()
        });

        // Stores whether the report could be sent to the reports channel
        let delivered;

        try {

            // Sends the report to the reports channel, with the files of the message
            delivered = await client.functions.reports.updateCard(report, { isNew: true, files: files });

        } catch (error) {

            // If there were no files, throws the error, as they were not the cause
            if (files.length === 0) throw error;

            // Warns through the console
            logger.warn(`The attachments of the report ${report.reportId} could not be sent, so it will be sent without them: ${error.message}`);

            // Marks the files as not attached, so the links to them are shown
            for (const attachment of report.message.attachments) attachment.preserved = false;

            // Sends the report without the files, so it is not lost
            delivered = await client.functions.reports.updateCard(report, { isNew: true });
        };

        // If it could not be delivered, deletes the report from the database
        if (!delivered) await client.functions.db.delData('report', report.reportId);

        // Responds with the result
        await respondResult(delivered);

        // If it was delivered, applies the automatic moderation, if needed
        if (delivered) await client.functions.reports.autoModerate(report);

    } catch (error) {

        // Shows an error through the console
        logger.error(error.stack);

        // Responds with an error message, if possible
        await respondResult(false).catch(() => null);
    };
};
