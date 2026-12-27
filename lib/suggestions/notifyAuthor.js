// Function to notify the author of a suggestion by a private message that its status has changed (if that change has to be notified), with the reason and the member of the staff who made it
export default async (suggestion, status, { moderator, reason, sanction } = {}) => {

    // Aborts if the change does not have to be notified
    if (!await client.functions.db.getConfig(`suggestions.notifyAuthor.${status}`)) return;

    // Stores the translations
    const locale = client.locale.lib.suggestions.notifyAuthor;

    // Stores the colors of each status
    const colors = { approved: 'correct', rejected: 'error', implemented: 'secondaryCorrect', removed: 'warning' };

    // Generates the embed of the notification
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${colors[status]}`)}`)
        .setAuthor({ name: client.baseGuild.name, iconURL: client.baseGuild.iconURL() || undefined })
        .setTitle(locale.titles[status])
        .setDescription(locale.descriptions[status])
        .addFields({ name: locale.yourSuggestion, value: client.functions.utils.truncate(suggestion.content, 1024), inline: false })
        .setFooter({ text: `ID: ${suggestion.suggestionId}` });

    // Adds the reason, if there is one
    if (reason) embed.addFields({ name: locale.reason, value: client.functions.utils.truncate(reason, 1024), inline: false });

    // Adds the sanction, if one was applied
    if (sanction) embed.addFields({ name: locale.sanction, value: sanction, inline: true });

    // Adds the member of the staff who made the change (or a generic name, if the privacy of the moderators is enabled)
    if (moderator) embed.addFields({ name: locale.moderator, value: await client.functions.moderation.getModeratorName(moderator), inline: true });

    // Generates a button to go to the suggestion, if it is still in the channel
    const components = status !== 'removed' && suggestion.message && suggestion.message.messageId ? [ new discord.ActionRowBuilder().addComponents(
        new discord.ButtonBuilder()
            .setLabel(locale.goToSuggestion)
            .setStyle(discord.ButtonStyle.Link)
            .setURL(`https://discord.com/channels/${client.baseGuild.id}/${suggestion.message.channelId}/${suggestion.message.messageId}`)
    )] : [];

    try {

        // Looks for the author
        const author = await client.users.fetch(suggestion.authorId);

        // Sends the notification to it
        await author.send({ embeds: [embed], components: components });

    } catch (error) {

        // Logs the error, if it was not because the user does not accept private messages
        if (!error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot could not notify the author ${suggestion.authorId} of the suggestion ${suggestion.suggestionId}: ${error.message}`);
    };
};
