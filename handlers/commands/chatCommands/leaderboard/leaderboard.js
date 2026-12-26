// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores all profiles of the members
        const memberProfiles = await client.functions.db.getData('profile');

        // Returns an error if there is no classification table
        if (!memberProfiles || memberProfiles.length === 0) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.noLeaderboard}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the settings of the leveling
        const leveling = await client.functions.db.getConfig('leveling');

        // Stores the rankings that are available, which are the experience one (only if the experience system is enabled) and the ones of the statistics
        const availableTypes = [
            ...(leveling.experienceSystemEnabled ? ['experience'] : []),
            ...(leveling.collectMessagesCount ? ['messagesCount'] : []),
            ...(leveling.collectVoiceTime ? ['aproxVoiceTime'] : []),
            'antiquity'
        ];

        // Stores the option of the type of ranking
        const typeOption = interaction.options.get(locale.appData.options.type.name);

        // Stores the type of ranking to show, if provided (or the first available one)
        const type = typeOption ? typeOption.value : availableTypes[0];

        // Returns an error if the chosen ranking is not available
        if (!availableTypes.includes(type)) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.unavailableType}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the entries of the leaderboard
        let entries = [];

        // Stores if the order must be inverted
        let invertedOrder = type === 'antiquity' ? true : false;

        // Postpones the bot's response
        await interaction.deferReply();

        // Stores the cache of the guild members
        const guildMembers = client.baseGuild.members.cache;

        // For each member in the profile database
        for (const memberProfile of memberProfiles) {

            // Looks for the member in the guild, passing cache to the function
            const member = await client.functions.utils.fetch('member', memberProfile.userId, null, guildMembers);

            // If the member was not in the guild and should not be shown, omits it
            if (commandConfig.hideNotPresent && !member) continue;

            // Omits if it is ancient classification and the member is no longer on the server
            if (type === 'antiquity' && !member) continue;

            // Uploads an entry to the array of entries
            entries.push({
                memberId: memberProfile.userId,
                memberTag: member ? `**${member.user.tag}**` : locale.unknownMember,
                experience: memberProfile.stats.experience,
                aproxVoiceTime: memberProfile.stats.aproxVoiceTime,
                messagesCount: memberProfile.stats.messagesCount,
                antiquity: member ? member.joinedTimestamp : null,
                lvl: memberProfile.stats.level
            });
        };

        // Sorts the entries from greatest to minor
        function compare(a, b) {

            // Places the first entry later if its value is lower (or earlier, if the order is inverted)
            if (a[type] < b[type]) return invertedOrder ? -1 : 1;

            // Places the first entry earlier if its value is greater (or later, if the order is inverted)
            if (a[type] > b[type]) return invertedOrder ? 1 : -1;

            // Keeps the order if both values are equal
            return 0;
        };

        // Compares and orders the entries array
        entries.sort(compare);

        // Stores the total pages
        const totalPages = Math.ceil(entries.length / 10);

        // Stores the option of the page
        const providedactualPageOption = interaction.options.get(locale.appData.options.page.name);

        // Stores the page to show, if provided
        const providedactualPage = providedactualPageOption ? providedactualPageOption.value : null;

        // Stores the current page (if one is provided, that is chosen)
        let actualPage = providedactualPage && providedactualPage <= totalPages ? providedactualPage : 1;

        // Stores the last interaction of the command
        let latestInteraction;

        // Shows the ranking until the navigation ends
        do {

            // Stores the first pages range index
            const fromRange = 10 * actualPage - 9;

            // Stores the last index of the page range
            const toRange = 10 * actualPage;

            // Stores the string for description
            let board = '';

            // For each specified range index
            for (let index = fromRange - 1; index < toRange; index++) {

                // Stores the iterated entry
                const entry = entries[index];

                // If there are no more entries left, aborts the loop
                if (!entry) break;

                // Depending on the type provided
                switch (type) {

                    // If wanted to show the experience table
                    case 'experience':

                        // Generates the experience table
                        board += `\n**#${index + 1}** • \`${entry.experience} ${locale.embed.board.experience}\` • \`${locale.embed.board.level} ${entry.lvl}\` • ${entry.memberTag}`;

                        // Exits the switch
                        break;

                    // If wanted to show the voice time
                    case 'aproxVoiceTime':

                        // Generates the voice time table
                        board += `\n**#${index + 1}** • \`${await client.functions.utils.msToTime(entry.aproxVoiceTime)}\` • ${entry.memberTag}`;

                        // Exits the switch
                        break;

                    // If wanted to show the table of messages sent
                    case 'messagesCount':

                        // Generates the table of messages sent
                        board += `\n**#${index + 1}** • \`${entry.messagesCount} ${locale.embed.board.messagesCount}\` • ${entry.memberTag}`;

                        // Exits the switch
                        break;

                    // If wanted to show the seniority table
                    case 'antiquity':

                        // Generates the seniority table
                        board += `\n**#${index + 1}** • \`${await client.functions.utils.msToTime(Date.now() - entry.antiquity)}\` • ${entry.memberTag}`;

                        // Exits the switch
                        break;
                };
            };

            // Generates an Embed as a page
            const newPageEmbed = new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
                .setTitle(`:trophy: ${locale.embed.title[type]}`)
                .setDescription(board)
                .setFooter({ text: await client.functions.utils.parseLocale(locale.embed.footer, { actualPage: actualPage, totalPages: totalPages }), iconURL: client.baseGuild.iconURL({dynamic: true}) });

            // Invokes the button navigation manager
            const buttonNavigationResult = await client.functions.managers.buttonNavigation(interaction, 'leaderboard', actualPage, totalPages, newPageEmbed, latestInteraction, null);

            // Stores the last interaction
            latestInteraction = buttonNavigationResult.latestInteraction;

            // Stores the new current page
            actualPage = buttonNavigationResult.newActualPage;

        // As long as it should not be aborted by inactivity, the loop will continue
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
                optionName: 'type',
                type: discord.ApplicationCommandOptionType.String,
                required: false,
                choices: [
                    {
                        choiceName: 'experience',
                        value: 'experience'
                    },
                    {
                        choiceName: 'aproxVoiceTime',
                        value: 'aproxVoiceTime'
                    },
                    {
                        choiceName: 'messagesCount',
                        value: 'messagesCount'
                    },
                    {
                        choiceName: 'antiquity',
                        value: 'antiquity'
                    }
                ]
            },
            {
                optionName: 'page',
                type: discord.ApplicationCommandOptionType.Integer,
                minValue: 1,
                required: false
            }
        ]
    }
};
