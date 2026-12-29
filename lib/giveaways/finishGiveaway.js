// Function to draw the winners of a giveaway (when it ends, or again later), which announces them in its channel, notifies them by private message and records it
// When a winner is replaced (by the staff, or because it lost the prize by not claiming it in time or by leaving the server), only that one is drawn again, among the participants who are not winners yet
// The winners who lost the prize, and the recent winners of the same recurring giveaway (if it excludes them), can not be drawn
// If the prize does not have to be claimed, who has to deliver it is notified at once, and the pending deliveries of the replaced winners are cancelled
export default async (giveaway, { moderator = client.user, reroll = false, replaceId = null, forfeitReason = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.finishGiveaway;

    // Stores the current winners, to know which ones are replaced
    const previousWinners = [...giveaway.winners];

    // Stores the members that can not be drawn, starting with the ones who lost the prize
    const excludedIds = [...giveaway.forfeited];

    // If one winner is replaced, excludes the current winners too, so they are not drawn again
    if (replaceId) excludedIds.push(...giveaway.winners, replaceId);

    // Stores the recurring giveaway from which it was published, if any
    const recurring = giveaway.recurringId ? await client.functions.db.getData('recurringGiveaway', giveaway.recurringId) : null;

    // If it excludes the recent winners of its repetitions
    if (recurring && recurring.winnerCooldown > 0) {

        // Stores the other repetitions that ended recently
        const recentGiveaways = await client.functions.db.getData('giveaway', null, { recurringId: recurring.recurringId, giveawayId: { $ne: giveaway.giveawayId }, endedTimestamp: { $gte: Date.now() - recurring.winnerCooldown } }) || [];

        // Excludes their winners
        for (const recentGiveaway of recentGiveaways) excludedIds.push(...recentGiveaway.winners);
    };

    // Stores the winners that are kept, if one of them is replaced
    const keptWinners = replaceId ? giveaway.winners.filter(winnerId => winnerId !== replaceId) : [];

    // Draws the new winners (only one, if one of them is replaced)
    // When all of them are drawn again, the current winners are excluded first, so others can win
    const newWinners = await client.functions.giveaways.drawWinners(giveaway, replaceId ? 1 : giveaway.winnersCount, reroll ? [...excludedIds, ...previousWinners] : excludedIds);

    // If there were not enough other participants, completes the winners with the current ones
    if (reroll && newWinners.length < giveaway.winnersCount) newWinners.push(...await client.functions.giveaways.drawWinners(giveaway, giveaway.winnersCount - newWinners.length, [...excludedIds, ...newWinners]));

    // Aborts if it is a new draw and nobody else could be drawn, so the current winners are kept (unless the winner is replaced because it lost the prize)
    if ((reroll || replaceId) && newWinners.length === 0 && !forfeitReason) return newWinners;

    // Stores the winners
    giveaway.winners = [...keptWinners, ...newWinners];

    // Stores the claims that are kept (the ones of the kept winners)
    const keptClaims = giveaway.claims.filter(claim => keptWinners.includes(claim.userId));

    // Stores the moment until which the new winners can claim the prize, if it has to be claimed
    const deadline = giveaway.claimTime > 0 ? Date.now() + giveaway.claimTime : null;

    // Stores the claims, with a pending one for each new winner if the prize has to be claimed
    giveaway.claims = [...keptClaims, ...(deadline ? newWinners.map(winnerId => ({ userId: winnerId, deadline: deadline })) : [])];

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

    // Stores whether the draw has to be announced (always the first one, and the next ones only if somebody was drawn)
    const announce = newWinners.length > 0 || (!reroll && !replaceId);

    // Looks for the channel of the giveaway
    const channel = giveaway.channelId ? await client.functions.utils.fetch('channel', giveaway.channelId) : null;

    // Stores the text of the announcement, with the time to claim the prize if it has to be claimed
    const announcement = newWinners.length > 0 ? `${await client.functions.utils.parseLocale(reroll || replaceId ? locale.rerollAnnouncement : locale.announcement, { winners: newWinners.map(winnerId => `<@${winnerId}>`).join(', '), prize: giveaway.prize })}${deadline ? `\n${await client.functions.utils.parseLocale(locale.claimBefore, { time: `<t:${Math.floor(deadline / 1000)}:R>` })}` : ''}` : await client.functions.utils.parseLocale(locale.noParticipants, { prize: giveaway.prize });

    // Announces the winners in the channel, replying to the message of the giveaway (and mentioning only the new winners), unless they are only announced by editing it
    const announcementMessage = announce && channel && giveaway.announceMode !== 'edit' ? await channel.send({ content: client.functions.utils.truncate(announcement, 2000), reply: giveaway.messageId ? { messageReference: giveaway.messageId, failIfNotExists: false } : undefined, allowedMentions: { users: newWinners, repliedUser: false } }).catch(error => logger.warn(`The winners of the giveaway ${giveaway.giveawayId} could not be announced: ${error.message}`)) : null;

    // Stores the announcement, so it can be deleted with the giveaway
    if (announcementMessage) await client.functions.db.setData('giveaway', giveaway.giveawayId, { $push: { announcementMessageIds: announcementMessage.id } });

    // Stores the link to the giveaway, if it has a message
    const url = giveaway.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}` : null;

    // Generates the row of the buttons of the notification
    const buttons = new discord.ActionRowBuilder();

    // Adds the button to claim the prize, if it has to be claimed
    if (deadline) buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveaway.giveawayId}:claim`).setLabel(locale.dm.claim).setEmoji('🎁').setStyle(discord.ButtonStyle.Success));

    // Adds the button to go to the giveaway, if it has a message
    if (url) buttons.addComponents(new discord.ButtonBuilder().setLabel(locale.dm.goToGiveaway).setStyle(discord.ButtonStyle.Link).setURL(url));

    // For each new winner (except the ones who were already winners and have been drawn again, as they were already notified)
    for (const winnerId of newWinners.filter(winnerId => !previousWinners.includes(winnerId))) {

        try {

            // Looks for the user
            const user = await client.users.fetch(winnerId);

            // Sends the notification to it, with the time to claim the prize if it has to be claimed
            const notice = await user.send({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                .setAuthor({ name: client.baseGuild.name, iconURL: client.baseGuild.iconURL() || undefined })
                .setTitle(`🎉 ${locale.dm.title}`)
                .setDescription(`${await client.functions.utils.parseLocale(locale.dm.description, { prize: giveaway.prize, guild: client.baseGuild.name })}${deadline ? `\n\n${await client.functions.utils.parseLocale(locale.dm.claimBefore, { time: `<t:${Math.floor(deadline / 1000)}:R>` })}` : ''}`)
                .setFooter({ text: `ID: ${giveaway.giveawayId}` })
            ], components: buttons.components.length > 0 ? [buttons] : [] });

            // Stores the notification, so it can be updated if the winner is replaced
            giveaway.winnerNotices.push({ userId: winnerId, channelId: notice.channelId, messageId: notice.id });

        } catch (error) {

            // Logs the error, if it was not because the user does not accept private messages
            if (!error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot could not notify the winner ${winnerId} of the giveaway ${giveaway.giveawayId}: ${error.message}`);
        };
    };

    // Saves the notifications of the winners
    await giveaway.save();

    // Stores the winners who have been replaced
    const replacedWinners = previousWinners.filter(winnerId => !giveaway.winners.includes(winnerId));

    // Updates their notifications, explaining why they are no longer winners (they lost the prize, or it was drawn again)
    await client.functions.giveaways.updateWinnerNotices(giveaway, replacedWinners, forfeitReason || 'redrawn');

    // Cancels their pending deliveries
    await client.functions.giveaways.cancelDeliveries(giveaway, replacedWinners);

    // Stores the warnings for the staff
    const warnings = [];

    // Notifies who has to deliver the prizes of the new winners, if they do not have to be claimed (adding the notices that could not be sent to the warnings)
    // The winners who are drawn again are not notified twice, as they already have a delivery (pending or done)
    if (!giveaway.claimTime) for (const winnerId of newWinners.filter(winnerId => !giveaway.deliveries.some(delivery => delivery.userId === winnerId && !delivery.cancelled))) warnings.push(...await client.functions.giveaways.notifyDelivery(giveaway, winnerId));

    // Adds why the replaced winner lost the prize (it did not claim it in time, or it left the server), if so
    if (forfeitReason) warnings.push(await client.functions.utils.parseLocale(forfeitReason === 'left' ? locale.leftServer : locale.unclaimed, { user: `<@${replaceId}>` }));

    // Adds that there were not enough participants for all the prizes, if so (when nobody won, it is already shown in the winners)
    if (giveaway.winners.length > 0 && giveaway.winners.length < giveaway.winnersCount) warnings.push(await client.functions.utils.parseLocale(locale.notEnoughParticipants, { winners: giveaway.winners.length, expected: giveaway.winnersCount }));

    // Joins the warnings, if there is any
    const warning = warnings.length > 0 ? warnings.join('\n') : null;

    // Records it
    await client.functions.giveaways.logEvent(giveaway, reroll || replaceId ? 'rerolled' : 'ended', { moderator: moderator, warning: warning });

    // Returns the new winners
    return newWinners;
};
