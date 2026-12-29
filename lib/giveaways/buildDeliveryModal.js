// Function to generate the form of who is notified to deliver the prizes of a giveaway (the channel, the members and roles mentioned in it, and the members notified by private message), with the current values
export default async (customId, delivery = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.deliveryModal;

    // Generates the selector of the channel, with the current one
    const channelSelect = new discord.ChannelSelectMenuBuilder().setCustomId('channel').setRequired(false).setMinValues(0).setMaxValues(1).setChannelTypes(discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement);

    // Adds the current channel, if there is one
    if (delivery.channelId) channelSelect.setDefaultChannels(delivery.channelId);

    // Generates the selector of the members and roles mentioned in the channel, with the current ones
    const mentionsSelect = new discord.MentionableSelectMenuBuilder().setCustomId('mentions').setRequired(false).setMinValues(0).setMaxValues(10);

    // Adds the current ones, as roles or members depending on whether they are roles of the server
    if (delivery.mentions && delivery.mentions.length > 0) mentionsSelect.setDefaultValues(delivery.mentions.map(id => ({ id: id, type: client.baseGuild.roles.cache.has(id) ? discord.SelectMenuDefaultValueType.Role : discord.SelectMenuDefaultValueType.User })));

    // Generates the selector of the members notified by private message, with the current ones
    const dmSelect = new discord.UserSelectMenuBuilder().setCustomId('dmUsers').setRequired(false).setMinValues(0).setMaxValues(10);

    // Adds the current ones, if there are any
    if (delivery.dmUserIds && delivery.dmUserIds.length > 0) dmSelect.setDefaultUsers(delivery.dmUserIds);

    // Returns the form
    return new discord.ModalBuilder()
        .setTitle(locale.title)
        .setCustomId(customId)
        .addLabelComponents(
            new discord.LabelBuilder().setLabel(locale.channel).setDescription(locale.channelDescription).setChannelSelectMenuComponent(channelSelect),
            new discord.LabelBuilder().setLabel(locale.mentions).setDescription(locale.mentionsDescription).setMentionableSelectMenuComponent(mentionsSelect),
            new discord.LabelBuilder().setLabel(locale.dmUsers).setDescription(locale.dmUsersDescription).setUserSelectMenuComponent(dmSelect)
        );
};
