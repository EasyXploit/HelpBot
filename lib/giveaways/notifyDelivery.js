// Function to notify who has to deliver the prize of a winner of a giveaway (when it claims it, or when it wins it if it does not have to be claimed), in the configured channel and by private message
// Returns the warnings for the staff, if a notice could not be sent
export default async (giveaway, userId) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.notifyDelivery;

    // Stores who has to be notified
    const delivery = giveaway.delivery || {};

    // Returns no warnings, as nobody has to be notified, if there is no channel nor members to notify
    if (!delivery.channelId && (!delivery.dmUserIds || delivery.dmUserIds.length === 0)) return [];

    // Stores the delivery of the prize of the winner
    const entry = { userId: userId, notices: [] };

    // Generates the notice
    const notice = await client.functions.giveaways.renderDeliveryNotice(giveaway, entry);

    // Creates an array to store the warnings
    const warnings = [];

    // If the notice has to be sent to a channel
    if (delivery.channelId) {

        // Looks for the channel
        const channel = await client.functions.utils.fetch('channel', delivery.channelId);

        // Stores the mentioned roles and members
        const mentions = delivery.mentions || [];

        // Stores the mentioned roles
        const roleIds = mentions.filter(id => client.baseGuild.roles.cache.has(id));

        // Sends the notice to the channel, mentioning only the configured roles and members
        const message = channel ? await channel.send({ ...notice, content: mentions.map(id => roleIds.includes(id) ? `<@&${id}>` : `<@${id}>`).join(' ') || undefined, allowedMentions: { roles: roleIds, users: mentions.filter(id => !roleIds.includes(id)) } }).catch(() => null) : null;

        // Stores the notice, or warns that it could not be sent
        if (message) entry.notices.push({ channelId: message.channelId, messageId: message.id });
        else warnings.push(await client.functions.utils.parseLocale(locale.channelFailed, { channel: `<#${delivery.channelId}>` }));
    };

    // For each member to notify by private message
    for (const dmUserId of delivery.dmUserIds || []) {

        // Sends the notice to it (or nothing, if it does not accept private messages)
        const message = await client.users.fetch(dmUserId).then(user => user.send(notice)).catch(() => null);

        // Stores the notice, or warns that it could not be sent
        if (message) entry.notices.push({ channelId: message.channelId, messageId: message.id });
        else warnings.push(await client.functions.utils.parseLocale(locale.dmFailed, { user: `<@${dmUserId}>` }));
    };

    // Adds the delivery to the giveaway, so its notices can be updated later
    giveaway.deliveries.push(entry);

    // Saves the giveaway
    await giveaway.save();

    // Returns the warnings
    return warnings;
};
