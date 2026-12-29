// Function to generate the notice to deliver the prize of a winner of a giveaway, which shows whether it is pending (with the button to mark it as delivered), delivered or cancelled
export default async (giveaway, entry) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.renderDeliveryNotice;

    // Stores the status of the delivery
    const status = entry.cancelled ? 'cancelled' : entry.deliveredTimestamp ? 'delivered' : 'pending';

    // Stores the colors of each status
    const colors = { pending: 'warning', delivered: 'correct', cancelled: 'error' };

    // Stores the emojis of each status
    const emojis = { pending: '🎁', delivered: '📦', cancelled: '✖️' };

    // Generates the embed of the notice
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${colors[status]}`)}`)
        .setTitle(`${emojis[status]} ${locale.titles[status]}`)
        .setDescription(`${await client.functions.utils.parseLocale(locale.descriptions[status], { winner: `<@${entry.userId}>`, prize: client.functions.utils.truncate(giveaway.prize, 200) })}.`)
        .addFields(
            { name: locale.winner, value: `<@${entry.userId}>`, inline: true },
            { name: locale.prize, value: client.functions.utils.truncate(giveaway.prize, 1024), inline: true }
        )
        .setFooter({ text: `ID: ${giveaway.giveawayId}` });

    // Adds who delivered it and when, if it was delivered
    if (status === 'delivered') embed.addFields({ name: locale.deliveredBy, value: `<@${entry.deliveredBy}> <t:${Math.floor(entry.deliveredTimestamp / 1000)}:R>`, inline: false });

    // Generates the row of the buttons
    const buttons = new discord.ActionRowBuilder();

    // Adds the button to mark it as delivered, if it is pending
    if (status === 'pending') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${giveaway.giveawayId}:deliver:${entry.userId}`).setLabel(locale.markDelivered).setEmoji('📦').setStyle(discord.ButtonStyle.Success));

    // Adds the button to go to the giveaway, if it has a message
    if (giveaway.messageId) buttons.addComponents(new discord.ButtonBuilder().setLabel(locale.goToGiveaway).setStyle(discord.ButtonStyle.Link).setURL(`https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}`));

    // Returns the notice
    return { embeds: [embed], components: buttons.components.length > 0 ? [buttons] : [] };
};
