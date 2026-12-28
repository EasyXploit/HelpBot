// Stores how many giveaways are shown on each page
const PAGE_SIZE = 5;

// Stores how long the ended giveaways are suggested without searching for them, in milliseconds
const RECENT_TIME = 30 * 86400000;

// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // If the member can not manage the giveaways, warns about it
        if (!await client.functions.giveaways.checkPermissions(interaction.member)) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.notAuthorized}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the translations of the statuses
        const statuses = client.locale.lib.giveaways.renderPanel.statuses;

        // Stores the chosen subcommand
        const subcommand = interaction.options.getSubcommand();

        // If a giveaway has to be managed
        if (subcommand === locale.appData.options.manage.name) {

            // Stores the ID of the chosen giveaway
            const giveawayId = interaction.options.getString(locale.appData.options.manage.options.giveaway.name).trim();

            // Looks for it
            const giveaway = await client.functions.db.getData('giveaway', giveawayId);

            // Looks for a recurring giveaway with that ID, if there is no giveaway with it
            const recurring = giveaway ? null : await client.functions.db.getData('recurringGiveaway', giveawayId);

            // If it is a recurring giveaway, responds privately with the panel to manage it
            if (recurring) return interaction.reply(await client.functions.giveaways.renderRecurringPanel(recurring));

            // If it does not exist, warns about it
            if (!giveaway) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.notFound}.`, locale.statusTitles.empty) ], flags: discord.MessageFlags.Ephemeral });

            // Responds privately with the panel to manage it
            return interaction.reply(await client.functions.giveaways.renderPanel(giveaway));
        };

        // Stores the chosen status, if any
        const status = interaction.options.getString(locale.appData.options.list.options.status.name);

        // Stores the translations of the recurring giveaways
        const recurringLocale = client.locale.lib.giveaways.renderRecurringPanel;

        // Looks for the giveaways with the chosen status (none, if only the recurring giveaways were chosen)
        const singleGiveaways = status === 'recurring' ? [] : await client.functions.db.getData('giveaway', null, status ? { status: status } : {}) || [];

        // Looks for the recurring giveaways to show (all of them without a status or with the recurring one, and the active ones with the scheduled status, as their next repetition is scheduled)
        const recurringGiveaways = !status || status === 'recurring' ? await client.functions.db.getData('recurringGiveaway', null, {}) || [] : status === 'scheduled' ? await client.functions.db.getData('recurringGiveaway', null, { status: 'active' }) || [] : [];

        // Joins them, from the newest
        const giveaways = [...singleGiveaways, ...recurringGiveaways].sort((first, second) => second.createdTimestamp - first.createdTimestamp);

        // If there are none, warns about it
        if (giveaways.length === 0) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.noGiveaways}.`, locale.statusTitles.empty) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the total of pages, and the current one
        let actualPage = 1, totalPages = Math.ceil(giveaways.length / PAGE_SIZE);

        // Stores the last interaction of the navigation
        let latestInteraction;

        // Shows the list until the navigation ends
        do {

            // Creates an array to store the entries of the page
            const entries = [];

            // For each giveaway of the page
            for (const giveaway of giveaways.slice((actualPage - 1) * PAGE_SIZE, actualPage * PAGE_SIZE)) {

                // If it is a recurring giveaway (the only ones with settings for their repetitions)
                if (giveaway.template) {

                    // Stores how often it is repeated
                    const frequency = await client.functions.utils.parseLocale(recurringLocale.frequencies[giveaway.frequency.unit][giveaway.frequency.every === 1 ? 'one' : 'other'], { count: giveaway.frequency.every });

                    // Adds its entry, with its ID (to manage it), its status, how often it is repeated and when the next repetition is published
                    entries.push(`\`${giveaway.recurringId}\` • ${recurringLocale.statuses[giveaway.status]} • 🔁 ${frequency}${giveaway.status === 'ended' ? '' : ` • <t:${Math.floor(giveaway.nextTimestamp / 1000)}:R>`}\n${client.functions.utils.truncate(giveaway.template.prize, 100)}`);

                    // Goes to the next one
                    continue;
                };

                // Stores the link to its message, if it has one
                const url = giveaway.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}` : null;

                // Stores its prize, shortened and without brackets, so it can be shown as a link
                const prize = client.functions.utils.truncate(giveaway.prize.replace(/[[\]]/g, ''), 100);

                // Adds its entry, with its ID (to manage it), its status, its participants, when it ends or ended, and its winners if it has ended
                entries.push(`\`${giveaway.giveawayId}\` • ${statuses[giveaway.status]} • 👥 ${giveaway.participants.length} • <t:${Math.floor((giveaway.status === 'scheduled' ? giveaway.startTimestamp : giveaway.endedTimestamp || giveaway.endTimestamp) / 1000)}:R>${giveaway.recurringId ? ' • 🔁' : ''}\n${url ? `[${prize}](${url})` : prize}${giveaway.status === 'ended' && giveaway.winners.length > 0 ? `\n🏆 ${client.functions.utils.truncate(giveaway.winners.map(winnerId => `<@${winnerId}>`).join(', '), 300)}` : ''}`);
            };

            // Generates the embed of the page
            const pageEmbed = new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`🎉 ${locale.embed.title}`)
                .setDescription(client.functions.utils.truncate(`${status ? `${status === 'recurring' ? `🔁 ${recurringLocale.title}` : statuses[status]}\n\n` : ''}${entries.join('\n\n')}`, 4096))
                .setFooter({ text: await client.functions.utils.parseLocale(locale.embed.page, { actualPage: actualPage, totalPages: totalPages, total: giveaways.length }), iconURL: client.baseGuild.iconURL() || undefined });

            // Invokes the button navigation manager
            const navigationResult = await client.functions.managers.buttonNavigation(interaction, 'giveaways', actualPage, totalPages, pageEmbed, latestInteraction, null);

            // Stores the last interaction
            latestInteraction = navigationResult.latestInteraction;

            // Stores the new current page
            actualPage = navigationResult.newActualPage;

        // Continues while the navigation is not ended by inactivity
        } while (actualPage !== false);

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the function that suggests the giveaways to manage, by their prize or their ID
export async function autocomplete(interaction, command, locale) {

    try {

        // Suggests nothing if the member can not manage the giveaways
        if (!await client.functions.giveaways.checkPermissions(interaction.member)) return await interaction.respond([]);

        // Stores the written text, in lower case
        const focusedValue = `${interaction.options.getFocused() || ''}`.trim().toLowerCase();

        // Stores the translations of the statuses of the giveaways and of the recurring giveaways
        const statuses = client.locale.lib.giveaways.renderPanel.statuses, recurringStatuses = client.locale.lib.giveaways.renderRecurringPanel.statuses;

        // Looks for the giveaways (all of them if something was written, or only the scheduled, the running and the recently ended ones otherwise)
        const giveaways = await client.functions.db.getData('giveaway', null, focusedValue ? {} : { $or: [{ status: { $in: ['scheduled', 'running'] } }, { status: 'ended', endedTimestamp: { $gte: Date.now() - RECENT_TIME } }] }) || [];

        // Looks for the recurring giveaways (all of them if something was written, or only the ones that have not ended otherwise)
        const recurringGiveaways = await client.functions.db.getData('recurringGiveaway', null, focusedValue ? {} : { status: { $in: ['active', 'paused'] } }) || [];

        // Generates the suggestions, from the newest, with their prize, their status and their ID
        const suggestions = [
            ...giveaways.map(giveaway => ({ createdTimestamp: giveaway.createdTimestamp, id: giveaway.giveawayId, prize: giveaway.prize, text: `${client.functions.utils.truncate(giveaway.prize, 60)} · ${statuses[giveaway.status]} · ${giveaway.giveawayId}` })),
            ...recurringGiveaways.map(recurring => ({ createdTimestamp: recurring.createdTimestamp, id: recurring.recurringId, prize: recurring.template.prize, text: `🔁 ${client.functions.utils.truncate(recurring.template.prize, 60)} · ${recurringStatuses[recurring.status]} · ${recurring.recurringId}` }))
        ].sort((first, second) => second.createdTimestamp - first.createdTimestamp);

        // Responds with the ones whose prize or ID contain the written text (25 at most)
        await interaction.respond(suggestions.filter(suggestion => !focusedValue || suggestion.prize.toLowerCase().includes(focusedValue) || suggestion.id.toLowerCase().includes(focusedValue)).slice(0, 25).map(suggestion => ({ name: client.functions.utils.truncate(suggestion.text, 100), value: suggestion.id })));

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('ManageEvents'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'list',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    {
                        optionName: 'status',
                        type: discord.ApplicationCommandOptionType.String,
                        required: false,
                        choices: [
                            { choiceName: 'scheduled', value: 'scheduled' },
                            { choiceName: 'running', value: 'running' },
                            { choiceName: 'ended', value: 'ended' },
                            { choiceName: 'cancelled', value: 'cancelled' },
                            { choiceName: 'recurring', value: 'recurring' }
                        ]
                    }
                ]
            },
            {
                optionName: 'manage',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    {
                        optionName: 'giveaway',
                        type: discord.ApplicationCommandOptionType.String,
                        required: true,
                        autocomplete: true
                    }
                ]
            }
        ]
    }
};
