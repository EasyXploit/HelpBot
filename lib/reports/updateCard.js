// Imports the necessary functions
import { quoteMessageContent } from './renderReport.js';

// Function to send or update the message of a report in the reports channel, with the given files if it is sent (returns whether it could be done)
// If "editOnly" is true, it is not sent again if its message no longer exists
export default async (report, { isNew = false, files = [], editOnly = false } = {}) => {

    // Generates the message of the report
    const payload = await client.functions.reports.renderReport(report);

    // If the report already has a message in the reports channel, tries to edit it
    if (report.card && report.card.messageId) {

        // Looks for the channel
        const cardChannel = await client.functions.utils.fetch('channel', report.card.channelId);

        // Looks for the message
        const cardMessage = cardChannel ? await client.functions.utils.fetch('message', report.card.messageId, cardChannel) : null;

        // If it was found, edits it and returns
        if (cardMessage) {

            // Edits it
            await cardMessage.edit(payload);

            // Returns that it was updated
            return true;
        };
    };

    // Returns if the message must not be sent again
    if (editOnly) return false;

    // Stores the settings of the reports
    const reportsConfig = await client.functions.db.getConfig('moderation.reports');

    // Looks for the reports channel
    const reportsChannel = reportsConfig.channelId && reportsConfig.channelId.length > 0 ? await client.functions.utils.fetch('channel', reportsConfig.channelId) : null;

    // If the channel is not configured or could not be found, warns about it and returns
    if (!reportsChannel) {

        // Warns about it
        logger.warn('A report could not be delivered, because the reports channel is not configured or could not be found');

        // Returns that it was not delivered
        return false;
    };

    // Checks if the bot has the necessary permissions in the channel
    const missingPermissions = await client.functions.utils.missingPermissions(reportsChannel, reportsChannel.guild.members.me, ['SendMessages', 'EmbedLinks', 'AttachFiles'], true);

    // If it does not have them
    if (missingPermissions) {

        // Warns about it
        logger.warn(`A report could not be delivered to the reports channel (#${reportsChannel.name}). The bot must have the following permissions on the channel: ${missingPermissions}`);

        // Returns that it was not delivered
        return false;
    };

    // Stores the content of the reported message
    const content = report.message && report.message.content ? report.message.content : '';

    // Attaches it as a file, if it is too long to be shown in the report
    if (quoteMessageContent(content).length > 1024) payload.files = [ new discord.AttachmentBuilder(Buffer.from(content, 'utf-8'), { name: `message-${report.message.id}.txt` }) ];

    // Attaches the given files (like the ones of the reported message)
    if (files.length > 0) payload.files = [...(payload.files || []), ...files];

    // Stores the roles to mention (only if the report is new)
    const mentionRoles = isNew ? reportsConfig.mentionRoles || [] : [];

    // Sends the message of the report, mentioning the roles
    const cardMessage = await reportsChannel.send({ ...payload, content: mentionRoles.length > 0 ? mentionRoles.map(roleId => `<@&${roleId}>`).join(' ') : undefined, allowedMentions: { roles: mentionRoles } });

    // Stores the message in the report
    report.card = { channelId: reportsChannel.id, messageId: cardMessage.id };

    // Saves the report
    await report.save();

    // Returns that it could be done
    return true;
};
