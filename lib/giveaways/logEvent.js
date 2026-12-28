// Function to send to the records channel an event of a giveaway (its start, its end, a new draw or its cancellation), with the member who made it and an optional warning
export default async (giveaway, event, { moderator = client.user, warning = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.logEvent;

    // Stores the colors of each event
    const colors = { started: 'logging', ended: 'correct', rerolled: 'correct', cancelled: 'error' };

    // Generates the embed of the record
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${colors[event]}`)}`)
        .setAuthor({ name: await client.functions.utils.parseLocale(locale.titles[event], { prize: client.functions.utils.truncate(giveaway.prize, 200) }), iconURL: client.baseGuild.iconURL() || undefined })
        .addFields(
            { name: locale.moderator, value: moderator.id === client.user.id ? locale.automatic : `<@${moderator.id}>`, inline: true },
            { name: locale.channel, value: giveaway.channelId ? `<#${giveaway.channelId}>` : '-', inline: true }
        )
        .setFooter({ text: `ID: ${giveaway.giveawayId}` });

    // Adds the participants, unless it has just started (as it has none yet)
    if (event !== 'started') embed.addFields({ name: locale.participants, value: `${giveaway.participants.length}`, inline: true });

    // Adds the end, if it has started
    if (event === 'started') embed.addFields({ name: locale.ends, value: `<t:${Math.floor(giveaway.endTimestamp / 1000)}:R>`, inline: true }, { name: locale.winnersCount, value: `${giveaway.winnersCount}`, inline: true });

    // Adds the winners, if it has ended or they have been drawn again
    if (event === 'ended' || event === 'rerolled') embed.addFields({ name: locale.winners, value: giveaway.winners.length > 0 ? client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}>`).join(', '), 1024) : locale.noWinners, inline: false });

    // Adds the warning, if there is one
    if (warning) embed.addFields({ name: `⚠️ ${locale.warning}`, value: warning, inline: false });

    // Sends the record
    await client.functions.managers.sendLog(event === 'started' ? 'giveawayStarted' : 'giveawayEnded', 'embed', embed);
};
