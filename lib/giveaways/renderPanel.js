// Function to generate the private panel to manage a giveaway, with a summary of it and the buttons of the actions that can be performed on it
export default async (giveaway) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.renderPanel;

    // Stores the ID of the giveaway
    const id = giveaway.giveawayId;

    // Stores the link to its message, if it has one
    const url = giveaway.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}` : null;

    // Generates the embed of the panel
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
        .setTitle(`🎉 ${locale.title}`)
        .setDescription(`**${client.functions.utils.truncate(giveaway.prize, 250)}**${url ? `\n[${locale.goToGiveaway}](${url})` : ''}`)
        .addFields(
            { name: locale.status, value: locale.statuses[giveaway.status], inline: true },
            { name: locale.participants, value: `${giveaway.participants.length}`, inline: true },
            { name: giveaway.status === 'running' ? locale.ends : locale.endedAt, value: `<t:${Math.floor((giveaway.endedTimestamp || giveaway.endTimestamp) / 1000)}:R>`, inline: true },
            { name: locale.winners, value: giveaway.winners.length > 0 ? client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}>`).join(', '), 1024) : locale.noWinners, inline: false }
        )
        .setFooter({ text: `ID: ${id}` });

    // Generates the row of the buttons
    const buttons = new discord.ActionRowBuilder();

    // If it is running, adds the buttons to change when it ends, to end it now and to cancel it
    if (giveaway.status === 'running') buttons.addComponents(
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:changeEnd`).setLabel(locale.buttons.changeEnd).setEmoji('⏱️').setStyle(discord.ButtonStyle.Secondary),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:end`).setLabel(locale.buttons.end).setEmoji('🏁').setStyle(discord.ButtonStyle.Success),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:cancel`).setLabel(locale.buttons.cancel).setEmoji('✖️').setStyle(discord.ButtonStyle.Danger)
    );

    // If it has ended, adds the button to draw all the winners again
    if (giveaway.status === 'ended') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${id}:reroll`).setLabel(locale.buttons.reroll).setEmoji('🔄').setStyle(discord.ButtonStyle.Primary));

    // Stores the rows of the panel
    const components = buttons.components.length > 0 ? [buttons] : [];

    // If it has ended with winners, adds a selector to replace one of them
    if (giveaway.status === 'ended' && giveaway.winners.length > 0) components.push(new discord.ActionRowBuilder().addComponents(new discord.StringSelectMenuBuilder()
        .setCustomId(`giveaway:${id}:replace`)
        .setPlaceholder(locale.replacePlaceholder)
        .addOptions(await Promise.all(giveaway.winners.slice(0, 25).map(async winnerId => {

            // Looks for the user of the winner, to show its name
            const user = await client.users.fetch(winnerId).catch(() => null);

            // Returns the option of the winner
            return { label: client.functions.utils.truncate(user ? user.tag : winnerId, 100), value: winnerId };
        })))));

    // Returns the panel
    return { embeds: [embed], components: components, flags: discord.MessageFlags.Ephemeral };
};
