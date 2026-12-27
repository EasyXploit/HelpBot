// Stores the color of each status of the suggestions
const STATUS_COLORS = { pending: 'primary', approved: 'correct', rejected: 'error', implemented: 'secondaryCorrect' };

// Function to generate the message of a suggestion in the suggestions channel, with its embed, the image of the bar of its votes and its voting buttons
export default async (suggestion) => {

    // Stores the translations
    const locale = client.locale.lib.suggestions.renderSuggestion;

    // Stores the amount of votes in favor and against
    const [positiveVotes, negativeVotes] = [suggestion.votes.up.length, suggestion.votes.down.length];

    // Stores the total of votes
    const totalVotes = positiveVotes + negativeVotes;

    // Stores the text of the votes
    const votesText = totalVotes > 0 ? await client.functions.utils.parseLocale(locale.votesText, { positive: positiveVotes, negative: negativeVotes, percentage: Math.round(positiveVotes * 100 / totalVotes) }) : locale.noVotes;

    // Looks for the author, to show its name and avatar
    const author = await client.users.fetch(suggestion.authorId).catch(() => null);

    // Generates the image of the bar of the votes
    const bar = new discord.AttachmentBuilder(client.functions.suggestions.drawBar(positiveVotes, negativeVotes, {
        positiveColor: await client.functions.db.getConfig('colors.correct'),
        negativeColor: await client.functions.db.getConfig('colors.error'),
        neutralColor: await client.functions.db.getConfig('colors.information')
    }), { name: 'votes.png' });

    // Generates the embed of the suggestion
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${STATUS_COLORS[suggestion.status] || 'primary'}`)}`)
        .setAuthor({ name: await client.functions.utils.parseLocale(locale.authorName, { member: author ? author.displayName : suggestion.authorId }), iconURL: author ? author.displayAvatarURL() : undefined })
        .setDescription(client.functions.utils.truncate(suggestion.content, 4096))
        .addFields(
            { name: locale.status, value: locale.statuses[suggestion.status], inline: true },
            { name: locale.votes, value: votesText, inline: true }
        )
        .setImage('attachment://votes.png')
        .setFooter({ text: `ID: ${suggestion.suggestionId}` })
        .setTimestamp(suggestion.createdTimestamp);

    // Adds the reason of the last change of status, if there is one
    if (suggestion.reason) embed.addFields({ name: locale.reason, value: client.functions.utils.truncate(suggestion.reason, 1024), inline: false });

    // Stores whether the voting is closed, as the suggestion was resolved
    const votingClosed = suggestion.status !== 'pending';

    // Generates the voting buttons
    const buttons = new discord.ActionRowBuilder().addComponents(
        new discord.ButtonBuilder()
            .setCustomId(`suggestion:${suggestion.suggestionId}:up`)
            .setLabel(`${locale.buttons.up} (${positiveVotes})`)
            .setEmoji('👍')
            .setStyle(discord.ButtonStyle.Success)
            .setDisabled(votingClosed),
        new discord.ButtonBuilder()
            .setCustomId(`suggestion:${suggestion.suggestionId}:down`)
            .setLabel(`${locale.buttons.down} (${negativeVotes})`)
            .setEmoji('👎')
            .setStyle(discord.ButtonStyle.Danger)
            .setDisabled(votingClosed)
    );

    // Returns the message (replacing the previous image of the bar, if it is edited)
    return { embeds: [embed], components: [buttons], files: [bar], attachments: [] };
};
