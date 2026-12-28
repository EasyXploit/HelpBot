// Function to generate the message of a giveaway, with its prize, its end, its winners or participants, its requirements, the button to take part and the one to claim the prize (while any winner can still claim it)
export default async (giveaway) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.renderGiveaway;

    // Stores whether the giveaway is running
    const isRunning = giveaway.status === 'running';

    // Stores the color of each status
    const colors = { running: 'primary', ended: 'correct', cancelled: 'error' };

    // Generates the embed of the giveaway
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${colors[giveaway.status]}`)}`)
        .setTitle(`🎉 ${client.functions.utils.truncate(giveaway.prize, 250)}`)
        .setFooter({ text: `ID: ${giveaway.giveawayId}` })
        .setTimestamp(giveaway.endedTimestamp || giveaway.endTimestamp);

    // Adds its description, if it has one
    if (giveaway.description) embed.setDescription(client.functions.utils.truncate(giveaway.description, 4096));

    // If it is running, adds when it ends and how many winners it will have
    if (isRunning) embed.addFields(
        { name: locale.ends, value: `<t:${Math.floor(giveaway.endTimestamp / 1000)}:R>`, inline: true },
        { name: locale.winnersCount, value: `${giveaway.winnersCount}`, inline: true }
    );

    // Stores the claims of the prize that are still pending
    const pendingClaims = giveaway.claims.filter(claim => !claim.claimedTimestamp && claim.deadline > Date.now());

    // If it has ended, adds its winners (with whether they have claimed the prize, if it has to be claimed)
    if (giveaway.status === 'ended') embed.addFields({ name: locale.winners, value: giveaway.winners.length > 0 ? client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}>${giveaway.claimTime > 0 ? ` ${giveaway.claims.some(claim => claim.userId === winnerId && claim.claimedTimestamp) ? '✅' : '⏳'}` : ''}`).join(', '), 1024) : locale.noWinners, inline: false });

    // If any winner can still claim the prize, adds until when
    if (giveaway.status === 'ended' && pendingClaims.length > 0) embed.addFields({ name: locale.claimBefore, value: `<t:${Math.floor(Math.max(...pendingClaims.map(claim => claim.deadline)) / 1000)}:R>`, inline: true });

    // If it has been cancelled, shows it
    if (giveaway.status === 'cancelled') embed.addFields({ name: locale.status, value: locale.cancelled, inline: true });

    // Adds the participants, the host and the requirements
    embed.addFields(
        { name: locale.participants, value: `${giveaway.participants.length}`, inline: true },
        { name: locale.host, value: `<@${giveaway.hostId}>`, inline: true },
        { name: locale.requirements, value: client.functions.utils.truncate((await client.functions.giveaways.describeRequirements(giveaway.requirements)).map(text => `• ${text}`).join('\n'), 1024), inline: false }
    );

    // Generates the row with the button to take part (disabled if the giveaway is not running)
    const button = new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder()
        .setCustomId(`giveaway:${giveaway.giveawayId}:join`)
        .setLabel(`${locale.join} (${giveaway.participants.length})`)
        .setEmoji('🎉')
        .setStyle(discord.ButtonStyle.Primary)
        .setDisabled(!isRunning));

    // Adds the button to claim the prize, if any winner can still claim it
    if (pendingClaims.length > 0) button.addComponents(new discord.ButtonBuilder()
        .setCustomId(`giveaway:${giveaway.giveawayId}:claim`)
        .setLabel(locale.claim)
        .setEmoji('🎁')
        .setStyle(discord.ButtonStyle.Success));

    // Returns the message (the mentions of the embed do not notify anybody)
    return { embeds: [embed], components: [button], allowedMentions: { parse: [] } };
};
