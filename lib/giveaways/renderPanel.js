// Function to generate the private panel to manage a giveaway, with a summary of it and the buttons of the actions that can be performed on it
export default async (giveaway) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.renderPanel;

    // Stores the ID of the giveaway
    const id = giveaway.giveawayId;

    // Stores the link to its message, if it has one
    const url = giveaway.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}` : null;

    // Function to get the text of whether a winner has claimed the prize, and whether it has been delivered
    const claimStatus = (winnerId) => {

        // Stores the claim of the winner
        const claim = giveaway.claims.find(entry => entry.userId === winnerId);

        // Stores the delivery of the prize of the winner, if it was not cancelled
        const delivery = giveaway.deliveries.find(entry => entry.userId === winnerId && !entry.cancelled);

        // Returns that it was delivered, if so
        if (delivery && delivery.deliveredTimestamp) return `📦 ${locale.delivered}`;

        // Returns that it is pending to be delivered, if who has to deliver it was notified and it does not have to be claimed
        if (delivery && !giveaway.claimTime) return `🎁 ${locale.pendingDelivery}`;

        // Returns that it was claimed, if so
        if (claim && claim.claimedTimestamp) return `✅ ${locale.claimed}${delivery ? ` · 🎁 ${locale.pendingDelivery}` : ''}`;

        // Returns until when it can be claimed, if it can still be claimed
        if (claim && claim.deadline > Date.now()) return `⏳ ${locale.pendingClaim} <t:${Math.floor(claim.deadline / 1000)}:R>`;

        // Returns nothing otherwise
        return '';
    };

    // Generates the embed of the panel
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
        .setTitle(`🎉 ${locale.title}`)
        .setDescription(`**${client.functions.utils.truncate(giveaway.prize, 250)}**${url ? `\n[${locale.goToGiveaway}](${url})` : ''}`)
        .addFields(
            { name: locale.status, value: locale.statuses[giveaway.status], inline: true },
            { name: locale.participants, value: `${giveaway.participants.length}`, inline: true },
            giveaway.status === 'scheduled' ? { name: locale.starts, value: `<t:${Math.floor(giveaway.startTimestamp / 1000)}:F>`, inline: true } : { name: giveaway.status === 'running' ? locale.ends : locale.endedAt, value: `<t:${Math.floor((giveaway.endedTimestamp || giveaway.endTimestamp) / 1000)}:R>`, inline: true },
            { name: locale.winners, value: giveaway.winners.length > 0 ? client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}> ${claimStatus(winnerId)}`.trim()).join('\n'), 1024) : locale.noWinners, inline: false },
            { name: `📬 ${locale.delivery}`, value: client.functions.utils.truncate(await client.functions.giveaways.formatDelivery(giveaway.delivery), 1024), inline: false }
        )
        .setFooter({ text: `ID: ${id}` });

    // Adds the time to claim the prize, if it has to be claimed
    if (giveaway.claimTime > 0) embed.addFields({ name: locale.claimTime, value: client.functions.utils.formatDuration(giveaway.claimTime), inline: true });

    // Adds that it is a repetition of a recurring giveaway, if so
    if (giveaway.recurringId) embed.addFields({ name: locale.recurring, value: `🔁 ${giveaway.recurringId}`, inline: true });

    // Generates the row of the buttons
    const buttons = new discord.ActionRowBuilder();

    // If it is scheduled, adds the buttons to publish it now, to change its start, its duration and its channel, and to cancel it
    if (giveaway.status === 'scheduled') buttons.addComponents(
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:start`).setLabel(locale.buttons.start).setEmoji('🚀').setStyle(discord.ButtonStyle.Success),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editSchedule`).setLabel(locale.buttons.editSchedule).setEmoji('⏰').setStyle(discord.ButtonStyle.Secondary),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:cancel`).setLabel(locale.buttons.cancel).setEmoji('✖️').setStyle(discord.ButtonStyle.Danger)
    );

    // If it is running, adds the buttons to change when it ends, to end it now and to cancel it
    if (giveaway.status === 'running') buttons.addComponents(
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:changeEnd`).setLabel(locale.buttons.changeEnd).setEmoji('⏱️').setStyle(discord.ButtonStyle.Secondary),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:end`).setLabel(locale.buttons.end).setEmoji('🏁').setStyle(discord.ButtonStyle.Success),
        new discord.ButtonBuilder().setCustomId(`giveaway:${id}:cancel`).setLabel(locale.buttons.cancel).setEmoji('✖️').setStyle(discord.ButtonStyle.Danger)
    );

    // If it has ended, adds the button to draw all the winners again
    if (giveaway.status === 'ended') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${id}:reroll`).setLabel(locale.buttons.reroll).setEmoji('🔄').setStyle(discord.ButtonStyle.Primary));

    // If it has not been cancelled, adds the button to change who is notified to deliver its prizes
    if (giveaway.status !== 'cancelled') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editDelivery`).setLabel(locale.buttons.editDelivery).setEmoji('📬').setStyle(discord.ButtonStyle.Secondary));

    // If it is a repetition of a recurring giveaway, adds the button to manage the recurring giveaway
    if (giveaway.recurringId) buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${giveaway.recurringId}:panel:${id}`).setLabel(locale.buttons.recurring).setEmoji('🔁').setStyle(discord.ButtonStyle.Secondary));

    // Stores the rows of the panel
    const components = buttons.components.length > 0 ? [buttons] : [];

    // If it is scheduled or running, adds the row of the buttons to change it
    if (['scheduled', 'running'].includes(giveaway.status)) {

        // Stores which requirements can be used, so the activity is only offered if its statistics are counted
        const available = await client.functions.giveaways.getAvailableRequirements();

        // Generates the row with the buttons to change its details, its minimums, its activity, its roles and whether it is shown as an event of the server
        const editButtons = new discord.ActionRowBuilder().addComponents(
            new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editDetails`).setLabel(locale.buttons.editDetails).setEmoji('✏️').setStyle(discord.ButtonStyle.Secondary),
            new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editMinimums`).setLabel(locale.buttons.editMinimums).setEmoji('📏').setStyle(discord.ButtonStyle.Secondary),
            ...(available.messages || available.voiceTime ? [new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editActivity`).setLabel(locale.buttons.editActivity).setEmoji('📊').setStyle(discord.ButtonStyle.Secondary)] : []),
            new discord.ButtonBuilder().setCustomId(`giveaway:${id}:editRoles`).setLabel(locale.buttons.editRoles).setEmoji('👥').setStyle(discord.ButtonStyle.Secondary),
            new discord.ButtonBuilder().setCustomId(`giveaway:${id}:toggleEvent`).setLabel(giveaway.createEvent ? locale.buttons.disableEvent : locale.buttons.enableEvent).setEmoji('📅').setStyle(discord.ButtonStyle.Secondary)
        );

        // Adds the row
        components.push(editButtons);
    };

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
