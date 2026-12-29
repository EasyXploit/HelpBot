// Function to generate the private panel to manage a recurring giveaway, with a summary of it and the buttons of the actions that can be performed on it
// The ID of the giveaway from whose panel it was opened is kept in the custom IDs, so the member can go back to it
export default async (recurring, backId = null) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.renderRecurringPanel;

    // Stores the ID of the recurring giveaway
    const id = recurring.recurringId;

    // Stores the giveaway to go back to (the one from which it was opened, or its last repetition)
    const returnId = backId || recurring.lastGiveawayId;

    // Stores the suffix of the custom IDs, with the giveaway to go back to
    const suffix = returnId ? `:${returnId}` : '';

    // Stores the text of how often it is repeated
    const frequency = await client.functions.utils.parseLocale(locale.frequencies[recurring.frequency.unit][recurring.frequency.every === 1 ? 'one' : 'other'], { count: recurring.frequency.every });

    // Stores the text of when it stops being repeated
    const limit = recurring.repetitionsLimit > 0 ? await client.functions.utils.parseLocale(locale.repetitionsLimit, { done: recurring.repetitionsDone, limit: recurring.repetitionsLimit }) : recurring.untilTimestamp > 0 ? await client.functions.utils.parseLocale(locale.until, { time: `<t:${Math.floor(recurring.untilTimestamp / 1000)}:f>` }) : await client.functions.utils.parseLocale(locale.unlimited, { done: recurring.repetitionsDone });

    // Generates the embed of the panel
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
        .setTitle(`🔁 ${locale.title}`)
        .setDescription(`**${client.functions.utils.truncate(recurring.template.prize, 250)}**${recurring.template.description ? `\n${client.functions.utils.truncate(recurring.template.description, 1000)}` : ''}`)
        .addFields(
            { name: locale.status, value: locale.statuses[recurring.status], inline: true },
            { name: locale.frequency, value: frequency, inline: true },
            { name: locale.next, value: recurring.status === 'ended' ? '-' : `<t:${Math.floor(recurring.nextTimestamp / 1000)}:f>`, inline: true },
            { name: locale.repetitions, value: limit, inline: true },
            { name: locale.duration, value: client.functions.utils.formatDuration(recurring.template.duration), inline: true },
            { name: locale.winnersCount, value: `${recurring.template.winnersCount}`, inline: true },
            { name: locale.channel, value: `<#${recurring.template.channelId}>`, inline: true },
            { name: locale.claimTime, value: recurring.template.claimTime > 0 ? client.functions.utils.formatDuration(recurring.template.claimTime) : locale.no, inline: true },
            { name: locale.winnerCooldown, value: recurring.winnerCooldown > 0 ? client.functions.utils.formatDuration(recurring.winnerCooldown) : locale.no, inline: true },
            { name: locale.deletePrevious, value: recurring.deletePrevious ? locale.yes : locale.no, inline: true },
            { name: `📬 ${locale.delivery}`, value: client.functions.utils.truncate(await client.functions.giveaways.formatDelivery(recurring.template.delivery), 1024), inline: false }
        )
        .setFooter({ text: `ID: ${id}` });

    // Generates the row of the buttons
    const buttons = new discord.ActionRowBuilder();

    // If it is active, adds the button to pause it
    if (recurring.status === 'active') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:pause${suffix}`).setLabel(locale.buttons.pause).setEmoji('⏸️').setStyle(discord.ButtonStyle.Secondary));

    // If it is paused, adds the button to resume it
    if (recurring.status === 'paused') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:resume${suffix}`).setLabel(locale.buttons.resume).setEmoji('▶️').setStyle(discord.ButtonStyle.Success));

    // If it has not ended, adds the buttons to edit the giveaways, to edit the repetition, to edit who is notified to deliver the prizes and to stop it
    if (recurring.status !== 'ended') buttons.addComponents(
        new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:edit${suffix}`).setLabel(locale.buttons.edit).setEmoji('✏️').setStyle(discord.ButtonStyle.Primary),
        new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:editRepeat${suffix}`).setLabel(locale.buttons.editRepeat).setEmoji('🔁').setStyle(discord.ButtonStyle.Primary),
        new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:editDelivery${suffix}`).setLabel(locale.buttons.editDelivery).setEmoji('📬').setStyle(discord.ButtonStyle.Primary),
        new discord.ButtonBuilder().setCustomId(`giveawayRecurring:${id}:stop${suffix}`).setLabel(locale.buttons.stop).setEmoji('⏹️').setStyle(discord.ButtonStyle.Danger)
    );

    // Generates the row of the button to go back
    const backButton = new discord.ActionRowBuilder();

    // Adds the button to go to the panel of the giveaway, if there is one
    if (returnId) backButton.addComponents(new discord.ButtonBuilder().setCustomId(`giveaway:${returnId}:panel`).setLabel(backId ? locale.buttons.back : locale.buttons.lastGiveaway).setEmoji(backId ? '↩️' : '🎉').setStyle(discord.ButtonStyle.Secondary));

    // Returns the panel
    return { embeds: [embed], components: [buttons, backButton].filter(row => row.components.length > 0), flags: discord.MessageFlags.Ephemeral };
};
