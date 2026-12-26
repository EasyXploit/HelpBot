// Function to generate the message of a report for the reports channel
export default async (report) => {

    // Stores the translations
    const locale = client.locale.lib.reports.renderReport;

    // Stores the color for each status of the report
    const statusColors = { pending: 'warning', assigned: 'primary', resolved: 'correct', dismissed: 'information' };

    // Generates the base embed of the report
    const reportEmbed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${statusColors[report.status] || 'warning'}`)}`)
        .setTitle(`📢 ${locale.title}`)
        .setFooter({ text: `ID: ${report.reportId}` })
        .setTimestamp(report.createdTimestamp);

    // If a user was reported
    if (report.target && report.target.userId) {

        // Stores the Id of the user
        const userId = report.target.userId;

        // Gets the profile of the user
        const memberProfile = await client.functions.db.getData('profile', userId);

        // Stores the amount of warnings of the user
        const warnsCount = memberProfile ? memberProfile.moderationLog.warnsHistory.length : 0;

        // Stores the amount of other reports about the user
        const previousReports = (await client.functions.db.getData('report', null, { 'target.userId': userId, reportId: { $ne: report.reportId } }) || []).length;

        // Adds the details of the user
        reportEmbed.addFields(
            { name: locale.reportedMember, value: `<@${userId}>\n\`${userId}\``, inline: true },
            { name: locale.accountCreated, value: `<t:${Math.round(discord.SnowflakeUtil.timestampFrom(userId) / 1000)}:R>`, inline: true },
            { name: locale.joinedServer, value: report.target.joinedTimestamp ? `<t:${Math.round(report.target.joinedTimestamp / 1000)}:R>` : `\`${locale.unknown}\``, inline: true },
            { name: locale.previousWarnings, value: warnsCount.toString(), inline: true },
            { name: locale.voiceChannel, value: report.target.voiceChannelId ? `<#${report.target.voiceChannelId}>` : `\`${locale.notInVoice}\``, inline: true },
            { name: locale.previousReports, value: previousReports.toString(), inline: true }
        );
    };

    // If a message was reported
    if (report.message && report.message.id) {

        // Stores the content of the message
        const content = report.message.content || '';

        // Stores it as a quote
        const quotedContent = quoteMessageContent(content);

        // Stores the note that says that the full message is attached
        const fullMessageNote = `\n*${locale.fullMessageAttached}*`;

        // Stores the value of the field, shortened if it does not fit (as the full message is attached in that case)
        const messageValue = content.length === 0 ? `\`${locale.isInsertion}\`` : quotedContent.length > 1024 ? `${client.functions.utils.truncate(quotedContent, 1024 - fullMessageNote.length)}${fullMessageNote}` : quotedContent;

        // Stores the link of the message, or when it was deleted if it no longer exists
        const messageLink = report.message.deletedTimestamp ? `🗑️ ${await client.functions.utils.parseLocale(locale.messageDeleted, { time: `<t:${Math.round(report.message.deletedTimestamp / 1000)}:R>` })}` : `[${locale.goToMessage}](${report.message.url})`;

        // Adds the content and the link of the message
        reportEmbed.addFields(
            { name: locale.reportedMessage, value: messageValue, inline: false },
            { name: locale.messageLink, value: `${messageLink} • <#${report.message.channelId}>`, inline: false }
        );

        // Stores the attachments of the message
        const attachments = report.message.attachments || [];

        // Stores the amount of files per field of the embed
        const chunkSize = 5;

        // Stores the total number of blocks
        const totalChunks = Math.ceil(attachments.length / chunkSize);

        // For each of the blocks, adds a field with the links to its files
        for (let currentChunk = 1; currentChunk <= totalChunks; currentChunk++) {

            // Declares the names of the files of this block
            const links = [];

            // Adds the name of each file of this block
            for (let index = chunkSize * (currentChunk - 1); index < Math.min(chunkSize * currentChunk, attachments.length); index++) {

                // Generates the name of the file
                const fileName = await client.functions.utils.parseLocale(locale.fileName, { fileNumber: index + 1, fileType: attachments[index].contentType || '?' });

                // Adds it, as a link unless it is attached to the message of the report
                links.push(attachments[index].preserved ? `📎 ${fileName}` : `[${fileName}](${attachments[index].url})`);
            };

            // Adds the field of the block
            reportEmbed.addFields({ name: await client.functions.utils.parseLocale(locale.attachedFiles, { currentChunk: currentChunk, totalChunks: totalChunks }), value: links.join(', '), inline: false });
        };
    };

    // Function to generate the text for the reports that do not fit
    const moreReports = async count => await client.functions.utils.parseLocale(locale.moreReports, { count: count });

    // Declares the list of the reports made by the members
    let reportsList = '';

    // Adds each report to the list, without exceeding the limit of 1024 characters of a field
    for (const [index, entry] of report.reports.entries()) {

        // Generates the row of the report, quoting its reason
        const row = `<@${entry.reporterId}> • <t:${Math.round(entry.timestamp / 1000)}:R>${entry.channelId ? ` • <#${entry.channelId}>` : ''}\n> ${client.functions.utils.truncate(entry.reason, 300).replaceAll('\n', '\n> ')}`;

        // Generates the list with it
        const newList = `${reportsList}${reportsList.length > 0 ? '\n\n' : ''}${row}`;

        // Stores the amount of following reports
        const remainingAfter = report.reports.length - index - 1;

        // Stores the space needed for their text, if this is not the last one
        const reservedLength = remainingAfter > 0 ? `\n\n${await moreReports(remainingAfter)}`.length : 0;

        // If the row does not fit, adds the text for the reports that do not fit (this one included) and stops
        if (newList.length + reservedLength > 1024) {

            // Adds the text of the reports that do not fit
            reportsList += `${reportsList.length > 0 ? '\n\n' : ''}${await moreReports(report.reports.length - index)}`;

            // Stops adding reports
            break;
        };

        // Adds the row
        reportsList = newList;
    };

    // Generates the text of the status
    const statusText = await client.functions.utils.parseLocale(locale.statuses[report.status], { member: `<@${report.status === 'assigned' ? report.assigneeId : report.closedById}>` });

    // Generates the moment in which it was closed, if so
    const closedText = report.closedTimestamp && ['resolved', 'dismissed'].includes(report.status) ? ` • <t:${Math.round(report.closedTimestamp / 1000)}:R>` : '';

    // Adds the reports
    reportEmbed.addFields({ name: await client.functions.utils.parseLocale(locale.reports, { count: report.reports.length }), value: reportsList, inline: false });

    // If sanctions were applied from the report
    if (report.actions && report.actions.length > 0) {

        // Stores the emojis of each sanction
        const actionEmojis = { warn: '⚠️', deleteMessage: '🧹', timeout: '🔇', kick: '👢', ban: '🔨' };

        // Declares the list of the sanctions
        let actionsList = '';

        // Adds the latest sanctions, while they fit in the limit of 1024 characters of a field
        for (const action of [...report.actions].reverse()) {

            // Generates the text of the sanction
            const actionText = await client.functions.utils.parseLocale(locale.actionTexts[action.type], { moderator: `<@${action.moderatorId}>`, duration: action.duration ? client.functions.utils.formatDuration(action.duration) : '' });

            // Generates the row of the sanction, quoting its reason (if any)
            const row = `${actionEmojis[action.type]} ${actionText}${action.automatic ? ` (🤖 ${locale.automatic})` : ''} • <t:${Math.round(action.timestamp / 1000)}:R>${action.reason ? `\n> ${client.functions.utils.truncate(action.reason, 200).replaceAll('\n', '\n> ')}` : ''}`;

            // If it does not fit, stops
            if (`${row}\n\n${actionsList}`.length > 1024) break;

            // Adds the row before the previous ones, so they are shown in chronological order
            actionsList = actionsList.length > 0 ? `${row}\n\n${actionsList}` : row;
        };

        // Adds the field of the sanctions
        reportEmbed.addFields({ name: locale.actionsTaken, value: actionsList, inline: false });
    };

    // If replies were sent to the reporters
    if (report.replies && report.replies.length > 0) {

        // Declares the list of the replies
        let repliesList = '';

        // Adds the latest replies, while they fit in the limit of 1024 characters of a field
        for (const reply of [...report.replies].reverse()) {

            // Generates the row of the reply, quoting its text
            const row = `💬 ${await client.functions.utils.parseLocale(locale.replyText, { moderator: `<@${reply.moderatorId}>` })} • <t:${Math.round(reply.timestamp / 1000)}:R>\n> ${client.functions.utils.truncate(reply.text, 200).replaceAll('\n', '\n> ')}`;

            // If it does not fit, stops
            if (`${row}\n\n${repliesList}`.length > 1024) break;

            // Adds the row before the previous ones, so they are shown in chronological order
            repliesList = repliesList.length > 0 ? `${row}\n\n${repliesList}` : row;
        };

        // Adds the field of the replies
        reportEmbed.addFields({ name: locale.repliesSent, value: repliesList, inline: false });
    };

    // If more information was requested to the reporters
    if (report.infoRequests && report.infoRequests.length > 0) {

        // Declares the list of the requests
        let infoList = '';

        // Adds the latest requests and their answers, while they fit in the limit of 1024 characters of a field
        for (const infoRequest of [...report.infoRequests].reverse()) {

            // Generates the answers of the request (or a text if there are none yet)
            const answers = infoRequest.answers.map(answer => `💬 <@${answer.reporterId}>: ${client.functions.utils.truncate(answer.text, 200).replaceAll('\n', ' ')}`);

            // Generates the row of the request, quoting its question
            const row = `❓ ${await client.functions.utils.parseLocale(locale.infoQuestion, { moderator: `<@${infoRequest.moderatorId}>` })} • <t:${Math.round(infoRequest.timestamp / 1000)}:R>\n> ${client.functions.utils.truncate(infoRequest.question, 200).replaceAll('\n', '\n> ')}\n${answers.length > 0 ? answers.join('\n') : `*${locale.waitingAnswers}*`}`;

            // If it does not fit, stops
            if (`${row}\n\n${infoList}`.length > 1024) break;

            // Adds the row before the previous ones, so they are shown in chronological order
            infoList = infoList.length > 0 ? `${row}\n\n${infoList}` : row;
        };

        // Adds the field of the additional information (if at least one request fits)
        if (infoList.length > 0) reportEmbed.addFields({ name: locale.additionalInfo, value: infoList, inline: false });
    };

    // Adds the status of the report
    reportEmbed.addFields({ name: locale.status, value: `${statusText}${closedText}`, inline: false });

    // Function to generate a button to handle the report
    const generateButton = (action, emoji, style) => new discord.ButtonBuilder()
        .setCustomId(`report:${report.reportId}:${action}`)
        .setLabel(locale.buttons[action])
        .setEmoji(emoji)
        .setStyle(style);

    // Declares the buttons to handle the report (the closed reports have no buttons)
    const buttons = [];

    // Adds the button to assign it, if it is pending
    if (report.status === 'pending') buttons.push(generateButton('assign', '🙋', discord.ButtonStyle.Primary));

    // Adds the button to unassign it, if it is assigned
    if (report.status === 'assigned') buttons.push(generateButton('unassign', '↩️', discord.ButtonStyle.Secondary));

    // Adds the button to resolve it, if it is open
    if (['pending', 'assigned'].includes(report.status)) buttons.push(generateButton('resolve', '✅', discord.ButtonStyle.Success), generateButton('dismiss', '🗑️', discord.ButtonStyle.Danger));

    // Adds the button to ask the reporters for more information, if it is open
    if (['pending', 'assigned'].includes(report.status)) buttons.push(generateButton('askInfo', '❓', discord.ButtonStyle.Secondary));

    // Adds the button of the history, if there is a reported user
    if (report.target && report.target.userId) buttons.push(generateButton('history', '📜', discord.ButtonStyle.Secondary));

    // Generates the rows of components, with the buttons to handle the report
    const components = buttons.length > 0 ? [ new discord.ActionRowBuilder().addComponents(buttons) ] : [];

    // If the report is open, adds the components to apply sanctions
    if (['pending', 'assigned'].includes(report.status)) {

        // Stores the settings of the reports
        const reportsConfig = await client.functions.db.getConfig('moderation.reports');

        // Stores the enabled sanctions
        const quickActions = reportsConfig.quickActions || [];

        // Stores if there is a reported user
        const hasTarget = !!(report.target && report.target.userId);

        // Stores if there is a reported message that has not been deleted yet
        const hasMessage = !!(report.message && report.message.id) && !report.message.deletedTimestamp && !(report.actions || []).some(action => action.type === 'deleteMessage');

        // Declares the buttons of the sanctions
        const sanctionButtons = [];

        // Adds the button to warn, if it is enabled
        if (hasTarget && quickActions.includes('warn')) sanctionButtons.push(generateButton('warn', '⚠️', discord.ButtonStyle.Secondary));

        // Adds the button to delete the message, if it is enabled
        if (hasMessage && quickActions.includes('deleteMessage')) sanctionButtons.push(generateButton('deleteMessage', '🧹', discord.ButtonStyle.Secondary));

        // Adds the button to kick, if it is enabled
        if (hasTarget && quickActions.includes('kick')) sanctionButtons.push(generateButton('kick', '👢', discord.ButtonStyle.Secondary));

        // Adds the button to ban, if it is enabled
        if (hasTarget && quickActions.includes('ban')) sanctionButtons.push(generateButton('ban', '🔨', discord.ButtonStyle.Secondary));

        // Adds the buttons in a row, if there is any
        if (sanctionButtons.length > 0) components.push(new discord.ActionRowBuilder().addComponents(sanctionButtons));

        // Stores the configured durations of the timeouts (up to 25, the limit of Discord)
        const timeoutDurations = (reportsConfig.timeoutDurations || []).slice(0, 25);

        // Adds a select menu with them, if timeouts can be applied
        if (hasTarget && quickActions.includes('timeout') && timeoutDurations.length > 0) components.push(new discord.ActionRowBuilder().addComponents(
            new discord.StringSelectMenuBuilder()
                .setCustomId(`report:${report.reportId}:timeout`)
                .setPlaceholder(`🔇 ${locale.timeoutPlaceholder}`)
                .addOptions(timeoutDurations.map(duration => ({ label: client.functions.utils.formatDuration(duration), value: duration.toString() })))
        ));
    };

    // Stores the templates of the replies
    const replyTemplates = ((await client.functions.db.getConfig('moderation.reports')).replyTemplates || []).slice(0, 24);

    // Adds a select menu to reply to the reporters (also in the closed reports), with the templates and the option to write a custom message
    components.push(new discord.ActionRowBuilder().addComponents(
        new discord.StringSelectMenuBuilder()
            .setCustomId(`report:${report.reportId}:reply`)
            .setPlaceholder(`💬 ${locale.replyPlaceholder}`)
            .addOptions([
                ...replyTemplates.map((template, index) => ({ label: client.functions.utils.truncate(template, 100), value: `template:${index}` })),
                { label: locale.customReply, value: 'custom', emoji: '✏️' }
            ])
    ));

    // Returns the message of the report
    return { embeds: [reportEmbed], components: components };
};

// Function to quote the content of a message, line by line
export function quoteMessageContent(content) {

    // Returns the content with each line quoted
    return content.split('\n').map(line => `> ${line}`).join('\n');
};
