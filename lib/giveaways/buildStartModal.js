// Function to generate the form of the start of a giveaway, with the current one
// When a scheduled giveaway is edited, the start is required, and the form also has its duration and its channel
export default async (customId, { startTimestamp = null, duration = null, channelId = null } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.startModal;

    // Stores whether a scheduled giveaway is edited
    const editing = duration !== null;

    // Stores the field of the start, with the current one
    const startField = new discord.TextInputBuilder().setCustomId('start').setStyle(discord.TextInputStyle.Short).setRequired(editing).setMaxLength(20).setPlaceholder(locale.placeholder);

    // Adds the current start, if it has one
    if (startTimestamp) startField.setValue(await client.functions.utils.dateTime.format(startTimestamp));

    // Generates the form with the field of the start, explaining in which time zone the dates are written
    const modal = new discord.ModalBuilder()
        .setTitle(locale.title)
        .setCustomId(customId)
        .addLabelComponents(new discord.LabelBuilder().setLabel(locale.start).setDescription(client.functions.utils.truncate(await client.functions.utils.parseLocale(editing ? locale.requiredDescription : locale.description, { timeZone: await client.functions.utils.dateTime.getTimeZone() }), 100)).setTextInputComponent(startField));

    // If a scheduled giveaway is edited, adds the fields of its duration and its channel
    if (editing) modal.addLabelComponents(
        new discord.LabelBuilder().setLabel(locale.duration).setDescription(locale.durationDescription).setTextInputComponent(new discord.TextInputBuilder().setCustomId('duration').setStyle(discord.TextInputStyle.Short).setRequired(true).setMaxLength(20).setValue(client.functions.utils.formatDuration(duration))),
        new discord.LabelBuilder().setLabel(locale.channel).setChannelSelectMenuComponent(new discord.ChannelSelectMenuBuilder().setCustomId('channel').setChannelTypes(discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement).setDefaultChannels(channelId))
    );

    // Returns the form
    return modal;
};
