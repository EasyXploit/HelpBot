// Function to mark the prize of a winner of a giveaway as delivered, which updates its notices, notifies the winner by private message and records it
// Returns whether it was marked (it is not, if it had already been delivered or it no longer has to be delivered)
export default async (giveaway, userId, member) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.markDelivered;

    // Stores the pending delivery of the winner
    const entry = giveaway.deliveries.find(delivery => delivery.userId === userId && !delivery.deliveredTimestamp && !delivery.cancelled);

    // Returns that it was not marked, if there is none
    if (!entry) return false;

    // Stores when it was delivered and who delivered it
    Object.assign(entry, { deliveredTimestamp: Date.now(), deliveredBy: member.id });

    // Saves the giveaway
    await giveaway.save();

    // Updates the notices
    await client.functions.giveaways.updateDeliveryNotices(giveaway, entry);

    // Notifies the winner by private message (ignoring the error, if it does not accept them)
    await client.users.fetch(userId).then(async user => user.send({ embeds: [ new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.correct')}`)
        .setAuthor({ name: client.baseGuild.name, iconURL: client.baseGuild.iconURL() || undefined })
        .setTitle(`📦 ${locale.title}`)
        .setDescription(`${await client.functions.utils.parseLocale(locale.description, { prize: giveaway.prize, guild: client.baseGuild.name })}.`)
        .setFooter({ text: `ID: ${giveaway.giveawayId}` })
    ] })).catch(() => null);

    // Records it, with the winner whose prize was delivered
    await client.functions.giveaways.logEvent(giveaway, 'delivered', { moderator: member, winnerId: userId });

    // Returns that it was marked
    return true;
};
