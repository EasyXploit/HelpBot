// Function to update the private messages that notified some winners of a giveaway, when they are replaced, explaining why they are no longer winners
// The reason is that it was drawn again ("redrawn"), that they did not claim the prize in time ("expired") or that they left the server ("left")
export default async (giveaway, userIds, reason) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.updateWinnerNotices;

    // Stores the notifications of those winners
    const notices = giveaway.winnerNotices.filter(notice => userIds.includes(notice.userId));

    // Aborts if there are none
    if (notices.length === 0) return;

    // Generates the new content of the notifications, without the button to claim the prize
    const content = { embeds: [ new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
        .setAuthor({ name: client.baseGuild.name, iconURL: client.baseGuild.iconURL() || undefined })
        .setTitle(`✖️ ${locale.title}`)
        .setDescription(`${await client.functions.utils.parseLocale(locale.reasons[reason], { prize: giveaway.prize, guild: client.baseGuild.name })}.`)
        .setFooter({ text: `ID: ${giveaway.giveawayId}` })
    ], components: giveaway.messageId ? [ new discord.ActionRowBuilder().addComponents(new discord.ButtonBuilder().setLabel(locale.goToGiveaway).setStyle(discord.ButtonStyle.Link).setURL(`https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}`)) ] : [] };

    // For each notification
    for (const notice of notices) {

        // Looks for its private channel
        const channel = await client.channels.fetch(notice.channelId).catch(() => null);

        // Looks for its message
        const message = channel ? await channel.messages.fetch(notice.messageId).catch(() => null) : null;

        // Updates it, if it still exists (ignoring the errors, as it can be deleted in the meantime)
        if (message) await message.edit(content).catch(error => logger.warn(`The notification of a winner of the giveaway ${giveaway.giveawayId} could not be updated: ${error.message}`));
    };
};
