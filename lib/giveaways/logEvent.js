// Function to send to the records channel an event of a giveaway (its scheduling, its start, its changes, its end, a new draw, a claimed or delivered prize or its cancellation), with the member who made it and an optional warning
export default async (giveaway, event, { moderator = client.user, warning = null, winnerId = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.logEvent;

    // Stores the colors of each event
    const colors = { scheduled: 'logging', started: 'logging', edited: 'logging', ended: 'correct', rerolled: 'correct', claimed: 'correct', delivered: 'correct', cancelled: 'error' };

    // Generates the embed of the record
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${colors[event]}`)}`)
        .setAuthor({ name: await client.functions.utils.parseLocale(locale.titles[event], { prize: client.functions.utils.truncate(giveaway.prize, 200) }), iconURL: client.baseGuild.iconURL() || undefined })
        .addFields(
            { name: locale.moderator, value: moderator.id === client.user.id ? locale.automatic : `<@${moderator.id}>`, inline: true },
            { name: locale.channel, value: giveaway.channelId ? `<#${giveaway.channelId}>` : '-', inline: true }
        )
        .setFooter({ text: `ID: ${giveaway.giveawayId}` });

    // Adds the participants, unless it has just been scheduled, started or changed, or a prize has been claimed or delivered
    if (!['scheduled', 'started', 'edited', 'claimed', 'delivered'].includes(event)) embed.addFields({ name: locale.participants, value: `${giveaway.participants.length}`, inline: true });

    // Adds the start, if it has been scheduled or it has been changed while scheduled
    if (event === 'scheduled' || (event === 'edited' && giveaway.status === 'scheduled')) embed.addFields({ name: locale.starts, value: `<t:${Math.floor(giveaway.startTimestamp / 1000)}:f>`, inline: true }, { name: locale.winnersCount, value: `${giveaway.winnersCount}`, inline: true });

    // Adds the end, if it has started or it has been changed while running
    if (event === 'started' || (event === 'edited' && giveaway.status === 'running')) embed.addFields({ name: locale.ends, value: `<t:${Math.floor(giveaway.endTimestamp / 1000)}:R>`, inline: true }, { name: locale.winnersCount, value: `${giveaway.winnersCount}`, inline: true });

    // Adds the winners, if it has ended or they have been drawn again
    if (event === 'ended' || event === 'rerolled') embed.addFields({ name: locale.winners, value: giveaway.winners.length > 0 ? client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}>`).join(', '), 1024) : locale.noWinners, inline: false });

    // Adds the winner whose prize was delivered, if so
    if (winnerId) embed.addFields({ name: locale.winner, value: `<@${winnerId}>`, inline: true });

    // Adds the warning, if there is one
    if (warning) embed.addFields({ name: `⚠️ ${locale.warning}`, value: warning, inline: false });

    // Sends the record
    await client.functions.managers.sendLog(['scheduled', 'started', 'edited'].includes(event) ? 'giveawayStarted' : 'giveawayEnded', 'embed', embed);
};
