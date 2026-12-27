// Stores how many suggestions are shown on each page
const PAGE_SIZE = 5;

// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the translations of the statuses
        const statuses = client.locale.lib.suggestions.renderSuggestion.statuses;

        // Stores what the member can do with the suggestions
        const { canResolve, canModerate } = await client.functions.suggestions.checkPermissions(interaction.member);

        // Stores whether the member is part of the staff of the suggestions, who can also see the removed suggestions and the history of the actions of the staff
        const isStaff = canResolve || canModerate;

        // Stores the chosen ID, if any
        const suggestionId = interaction.options.get(locale.appData.options.id.name) ? interaction.options.get(locale.appData.options.id.name).value.trim() : null;

        // If a suggestion has to be shown in full
        if (suggestionId) {

            // Looks for it
            const suggestion = await client.functions.db.getData('suggestion', suggestionId);

            // If it does not exist, or it was removed and the member is not part of the staff, warns that it was not found
            if (!suggestion || (suggestion.status === 'removed' && !isStaff)) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.notFound}.`, locale.statusTitles.empty) ], flags: discord.MessageFlags.Ephemeral });

            // Generates its message, without its voting buttons
            const { embeds, files } = await client.functions.suggestions.renderSuggestion(suggestion);

            // Adds the history of the actions of the staff, if the member is part of the staff and it has any
            if (isStaff && suggestion.history.length > 0) embeds[0].addFields({ name: locale.history, value: client.functions.utils.truncate((await client.functions.suggestions.formatHistory(suggestion, 5)).join('\n'), 1024), inline: false });

            // Generates the row of the buttons of the suggestion
            const buttons = new discord.ActionRowBuilder();

            // Adds a button to open the panel to manage it, if the member is part of the staff (so the suggestions without message can also be managed), unless it was removed
            if (isStaff && suggestion.status !== 'removed') buttons.addComponents(new discord.ButtonBuilder().setCustomId(`suggestion:${suggestion.suggestionId}:panel`).setLabel(locale.manage).setEmoji('🛠️').setStyle(discord.ButtonStyle.Primary));

            // Adds a button to go to its message, if it still has one
            if (suggestion.message && suggestion.message.messageId) buttons.addComponents(new discord.ButtonBuilder().setLabel(locale.goToSuggestion).setStyle(discord.ButtonStyle.Link).setURL(`https://discord.com/channels/${client.baseGuild.id}/${suggestion.message.channelId}/${suggestion.message.messageId}`));

            // Stores the components, only if there is any button
            const components = buttons.components.length > 0 ? [buttons] : [];

            // Responds privately with the suggestion
            return interaction.reply({ embeds: embeds, files: files, components: components, flags: discord.MessageFlags.Ephemeral });
        };

        // Stores the chosen status, if any
        const status = interaction.options.get(locale.appData.options.status.name) ? interaction.options.get(locale.appData.options.status.name).value : null;

        // If the removed suggestions were chosen and the member is not part of the staff, warns that it can not see them
        if (status === 'removed' && !isStaff) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.removedStaffOnly}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the ID of the member whose suggestions are shown, if one was chosen (everybody otherwise)
        const targetUserId = interaction.options.get(locale.appData.options.user.name) ? interaction.options.get(locale.appData.options.user.name).value : null;

        // Generates the filters of the search (without the removed suggestions, unless they were chosen)
        const filters = { status: status || { $ne: 'removed' } };

        // Adds the member to the filters, if there is one
        if (targetUserId) filters.authorId = targetUserId;

        // Looks for the suggestions, from the newest
        const suggestions = (await client.functions.db.getData('suggestion', null, filters) || []).sort((first, second) => second.createdTimestamp - first.createdTimestamp);

        // If there are none, warns about it
        if (suggestions.length === 0) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('information', `${locale.noSuggestions}.`, locale.statusTitles.empty) ], flags: discord.MessageFlags.Ephemeral });

        // Stores the description of what is shown
        const description = `${targetUserId ? await client.functions.utils.parseLocale(locale.ofMember, { member: `<@${targetUserId}>` }) : locale.ofEverybody}${status ? ` • ${statuses[status]}` : ''}`;

        // Stores the total of pages, and the current one
        let actualPage = 1, totalPages = Math.ceil(suggestions.length / PAGE_SIZE);

        // Stores the last interaction of the navigation
        let latestInteraction;

        // Shows the list until the navigation ends
        do {

            // Creates an array to store the entries of the page
            const entries = [];

            // For each suggestion of the page
            for (const suggestion of suggestions.slice((actualPage - 1) * PAGE_SIZE, actualPage * PAGE_SIZE)) {

                // Stores its text, shortened and in a single line
                const text = client.functions.utils.truncate(suggestion.content.replace(/\s+/g, ' '), 150);

                // Stores the link to its message, if it has one
                const url = suggestion.message && suggestion.message.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${suggestion.message.channelId}/${suggestion.message.messageId}` : null;

                // Adds its entry (with its ID, to see it in full), with its author if the suggestions of everybody are shown
                entries.push(`\`${suggestion.suggestionId}\` • ${statuses[suggestion.status]} • 👍 ${suggestion.votes.up.length} · 👎 ${suggestion.votes.down.length} • <t:${Math.floor(suggestion.createdTimestamp / 1000)}:R>${targetUserId ? '' : ` • <@${suggestion.authorId}>`}\n${url ? `[${text.replace(/[[\]]/g, '')}](${url})` : text}`);
            };

            // Generates the embed of the page
            const pageEmbed = new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`💡 ${locale.embed.title}`)
                .setDescription(client.functions.utils.truncate(`${description}\n\n${entries.join('\n\n')}`, 4096))
                .setFooter({ text: await client.functions.utils.parseLocale(locale.embed.page, { actualPage: actualPage, totalPages: totalPages, total: suggestions.length }), iconURL: client.baseGuild.iconURL() || undefined });

            // Invokes the button navigation manager
            const navigationResult = await client.functions.managers.buttonNavigation(interaction, 'suggestions', actualPage, totalPages, pageEmbed, latestInteraction, null);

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

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: null,
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'status',
                type: discord.ApplicationCommandOptionType.String,
                required: false,
                choices: [
                    { choiceName: 'pending', value: 'pending' },
                    { choiceName: 'approved', value: 'approved' },
                    { choiceName: 'rejected', value: 'rejected' },
                    { choiceName: 'implemented', value: 'implemented' },
                    { choiceName: 'removed', value: 'removed' }
                ]
            },
            {
                optionName: 'user',
                type: discord.ApplicationCommandOptionType.User,
                required: false
            },
            {
                optionName: 'id',
                type: discord.ApplicationCommandOptionType.String,
                required: false
            }
        ]
    }
};
