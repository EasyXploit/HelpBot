// Function to generate the text of who is notified to deliver the prizes of a giveaway (the channel with the members and roles mentioned in it, and the members notified by private message)
export default async (delivery) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.formatDelivery;

    // Function to write the mention of a member or a role, depending on whether it is a role of the server
    const mention = id => client.baseGuild.roles.cache.has(id) ? `<@&${id}>` : `<@${id}>`;

    // Creates an array to store the lines of the text
    const lines = [];

    // Adds the channel, with the members and roles mentioned in it, if the notice is sent to a channel
    if (delivery && delivery.channelId) lines.push(`📢 <#${delivery.channelId}>${delivery.mentions && delivery.mentions.length > 0 ? ` · ${delivery.mentions.map(mention).join(', ')}` : ''}`);

    // Adds the members notified by private message, if there are any
    if (delivery && delivery.dmUserIds && delivery.dmUserIds.length > 0) lines.push(`✉️ ${delivery.dmUserIds.map(id => `<@${id}>`).join(', ')}`);

    // Returns the text, or that nobody is notified
    return lines.length > 0 ? lines.join('\n') : locale.nobody;
};
