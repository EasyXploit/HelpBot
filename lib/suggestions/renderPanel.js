// Function to generate the private panel to manage a suggestion, with a summary of it and the buttons of the actions that can be performed on it
export default async (suggestion) => {

    // Stores the translations
    const locale = client.locale.lib.suggestions.renderPanel;

    // Stores the translations of the statuses
    const statuses = client.locale.lib.suggestions.renderSuggestion.statuses;

    // Stores the amount of votes in favor and against
    const [positiveVotes, negativeVotes] = [suggestion.votes.up.length, suggestion.votes.down.length];

    // Generates the embed of the panel
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
        .setTitle(`💡 ${locale.title}`)
        .setDescription(await client.functions.utils.parseLocale(locale.description, { member: `<@${suggestion.authorId}>` }))
        .addFields(
            { name: locale.suggestion, value: client.functions.utils.truncate(suggestion.content, 1024), inline: false },
            { name: locale.status, value: statuses[suggestion.status], inline: true },
            { name: locale.votes, value: `👍 ${positiveVotes} · 👎 ${negativeVotes}`, inline: true }
        )
        .setFooter({ text: `ID: ${suggestion.suggestionId}` });

    // Stores the ID of the suggestion
    const id = suggestion.suggestionId;

    // Generates the buttons to change the status
    const statusButtons = new discord.ActionRowBuilder().addComponents(
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:approve`).setLabel(locale.buttons.approve).setEmoji('✅').setStyle(discord.ButtonStyle.Success).setDisabled(suggestion.status === 'approved'),
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:reject`).setLabel(locale.buttons.reject).setEmoji('✖️').setStyle(discord.ButtonStyle.Danger).setDisabled(suggestion.status === 'rejected'),
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:implement`).setLabel(locale.buttons.implement).setEmoji('🚀').setStyle(discord.ButtonStyle.Primary).setDisabled(suggestion.status === 'implemented'),
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:reopen`).setLabel(locale.buttons.reopen).setEmoji('🔄').setStyle(discord.ButtonStyle.Secondary).setDisabled(suggestion.status === 'pending')
    );

    // Generates the buttons to remove the suggestion and to see its history
    const otherButtons = new discord.ActionRowBuilder().addComponents(
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:remove`).setLabel(locale.buttons.remove).setEmoji('🗑️').setStyle(discord.ButtonStyle.Danger),
        new discord.ButtonBuilder().setCustomId(`suggestion:${id}:history`).setLabel(locale.buttons.history).setEmoji('📜').setStyle(discord.ButtonStyle.Secondary)
    );

    // Returns the panel
    return { embeds: [embed], components: [statusButtons, otherButtons], flags: discord.MessageFlags.Ephemeral };
};
