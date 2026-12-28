// Function to draw the winners of a giveaway (when it ends, or again later), which announces them in its channel, notifies them by private message and records it
// When a winner is replaced, only that one is drawn again, among the participants who are not winners yet
export default async (giveaway, { moderator = client.user, reroll = false, replaceId = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.finishGiveaway;

    // Stores the winners that are kept, if one of them is replaced
    const keptWinners = replaceId ? giveaway.winners.filter(winnerId => winnerId !== replaceId) : [];

    // Draws the new winners (only one, if one of them is replaced)
    const newWinners = await client.functions.giveaways.drawWinners(giveaway, replaceId ? 1 : giveaway.winnersCount, replaceId ? giveaway.winners : []);

    // Aborts if it is a new draw and nobody else could be drawn, so the current winners are kept
    if ((reroll || replaceId) && newWinners.length === 0) return newWinners;

    // Stores the winners
    giveaway.winners = [...keptWinners, ...newWinners];

    // Marks it as ended
    giveaway.status = 'ended';

    // Stores when it ended, if it is the first draw
    if (!giveaway.endedTimestamp) giveaway.endedTimestamp = Date.now();

    // Records the draw
    giveaway.draws.push({ winners: newWinners, memberId: moderator.id, reroll: reroll || !!replaceId, timestamp: Date.now() });

    // Saves the giveaway
    await giveaway.save();

    // Updates its message at once
    await client.functions.giveaways.updateMessage(giveaway.giveawayId, { immediate: true });

    // Ends its event of the server, if it has one and it is the first draw
    if (!reroll && !replaceId) await client.functions.giveaways.closeEvent(giveaway);

    // Looks for the channel of the giveaway
    const channel = giveaway.channelId ? await client.functions.utils.fetch('channel', giveaway.channelId) : null;

    // Stores the text of the announcement
    const announcement = newWinners.length > 0 ? await client.functions.utils.parseLocale(reroll || replaceId ? locale.rerollAnnouncement : locale.announcement, { winners: newWinners.map(winnerId => `<@${winnerId}>`).join(', '), prize: giveaway.prize }) : await client.functions.utils.parseLocale(locale.noParticipants, { prize: giveaway.prize });

    // Announces the winners in the channel, replying to the message of the giveaway (and mentioning only the new winners), unless they are only announced by editing it
    if (channel && giveaway.announceMode !== 'edit') await channel.send({ content: client.functions.utils.truncate(announcement, 2000), reply: giveaway.messageId ? { messageReference: giveaway.messageId, failIfNotExists: false } : undefined, allowedMentions: { users: newWinners, repliedUser: false } }).catch(error => logger.warn(`The winners of the giveaway ${giveaway.giveawayId} could not be announced: ${error.message}`));

    // Stores the link to the giveaway, if it has a message
    const url = giveaway.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}` : null;

    // For each new winner
    for (const winnerId of newWinners) {

        try {

            // Looks for the user
            const user = await client.users.fetch(winnerId);

            // Sends the notification to it, with a button to go to the giveaway if it has a message
            await user.send({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                .setAuthor({ name: client.baseGuild.name, iconURL: client.baseGuild.iconURL() || undefined })
                .setTitle(`🎉 ${locale.dm.title}`)
                .setDescription(await client.functions.utils.parseLocale(locale.dm.description, { prize: giveaway.prize, guild: client.baseGuild.name }))
                .setFooter({ text: `ID: ${giveaway.giveawayId}` })
            ], components: url ? [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setLabel(locale.dm.goToGiveaway).setStyle(discord.ButtonStyle.Link).setURL(url)) ] : [] });

        } catch (error) {

            // Logs the error, if it was not because the user does not accept private messages
            if (!error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot could not notify the winner ${winnerId} of the giveaway ${giveaway.giveawayId}: ${error.message}`);
        };
    };

    // Stores a warning for the staff, if there were not enough participants for all the prizes
    const warning = giveaway.winners.length < giveaway.winnersCount ? await client.functions.utils.parseLocale(locale.notEnoughParticipants, { winners: giveaway.winners.length, expected: giveaway.winnersCount }) : null;

    // Records it
    await client.functions.giveaways.logEvent(giveaway, reroll || replaceId ? 'rerolled' : 'ended', { moderator: moderator, warning: warning });

    // Returns the new winners
    return newWinners;
};
