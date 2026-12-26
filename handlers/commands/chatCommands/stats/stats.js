// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Looks for the member in the guild
        const member = await client.functions.utils.fetch('member', interaction.options.get(locale.appData.options.user.name)?.value ?? interaction.member.id);

        // If  not found, returns an error
        if (!member) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.unknownMember}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the member's profile, or one with empty statistics if the member does not have one yet (until they send messages or join a voice channel)
        const memberProfile = await client.functions.db.getData('profile', member.id) || { stats: { experience: 0, level: 0, aproxVoiceTime: 0, messagesCount: 0 } };

        // To check if the role can win XP or not
        const notAuthorizedToEarnXp = await client.functions.utils.checkAuthorization(member, { bypassIds: await client.functions.db.getConfig('leveling.wontEarnXP') });

        // Function to compare an array
        function compare(a, b) {

            // Places the first reward later if it needs a higher level
            if (a.requiredLevel > b.requiredLevel) return 1;

            // Places the first reward earlier if it needs a lower level
            if (a.requiredLevel < b.requiredLevel) return -1;

            // Keeps the order if both need the same level
            return 0;
        };

        // Stores the rewards for level up
        const levelingRewards = await client.functions.db.getConfig('leveling.rewards');

        // Compares and orders the rewards array
        const sortedRewards = levelingRewards.sort(compare);

        // Stores the next rewarded roles
        let nextRewardedRoles = {};

        // For each reward above the level of the member
        for (const reward of sortedRewards.filter(reward => reward.requiredLevel >= memberProfile.stats.level + 1)) {

            // Stores the roles of the reward that the member does not have yet (for example, because they were kept from a previous reward), and that still exist
            const newRoles = reward.roles.filter(roleId => !member.roles.cache.has(roleId) && interaction.guild.roles.cache.has(roleId));

            // If there is any, stores them as the next reward and stops the loop
            if (newRoles.length > 0) {

                // Stores the roles as the next reward, with its level
                nextRewardedRoles = { roles: newRoles, requiredLevel: reward.requiredLevel };

                // Stops the loop
                break;
            };
        };

        // Stores the next default reward
        let nextRewards = locale.defaultReward;

        // If an upcoming reward was found
        if (nextRewardedRoles.roles) {

            // Stores the names of the reward roles
            const roleNames = [];

            // For each role Id of the reward
            for (const roleId of nextRewardedRoles.roles) {

                // Searches the role (or returns "null" if it no longer exists)
                const role = await interaction.guild.roles.fetch(roleId).catch(() => null);

                // If the role exists, stores its name
                if (role) roleNames.push(role.name);
            };

            // If any role was found, overwrites the variable "nextRewards" with the results obtained
            if (roleNames.length > 0) nextRewards = `${roleNames.join(', ')} (${locale.statsEmbed.level} ${nextRewardedRoles.requiredLevel})`;
        };

        // Stores the approximate voice time
        const aproxVoiceTime = memberProfile.stats.aproxVoiceTime > 0 ? `\`${await client.functions.utils.msToTime(memberProfile.stats.aproxVoiceTime)}\`` : '`00:00:00`';

        // Calculates the necessary XP by default for the next level
        const neededExperience = await client.functions.leveling.getNeededExperience(memberProfile.stats.experience);

        // Stores which statistics are active (the experience ones, only if the experience system is enabled, and the rest, only if they are collected)
        const leveling = await client.functions.db.getConfig('leveling');

        // Stores the fields of the statistics that are active
        const fields = [
            ...(leveling.experienceSystemEnabled ? [
                { name: locale.statsEmbed.actualLevel, value: `\`${memberProfile.stats.level}\``, inline: true },
                { name: locale.statsEmbed.experience, value: `\`${memberProfile.stats.experience}\``, inline: true },
                { name: locale.statsEmbed.xpToNextLevel, value: notAuthorizedToEarnXp ? `\`${locale.statsEmbed.noXpToNextLevel}\`` : `\`${neededExperience.experience}\``, inline: true }
            ] : []),
            ...(leveling.collectMessagesCount ? [{ name: locale.statsEmbed.messagesCount, value: `\`${memberProfile.stats.messagesCount}\``, inline: true }] : []),
            ...(leveling.collectVoiceTime ? [{ name: locale.statsEmbed.voiceTime, value: `\`${aproxVoiceTime}\``, inline: true }] : []),
            { name: locale.statsEmbed.antiquity, value: `\`${await client.functions.utils.msToTime(Date.now() - member.joinedTimestamp)}\``, inline: true },
            ...(leveling.experienceSystemEnabled ? [{ name: locale.statsEmbed.nextRewards, value: notAuthorizedToEarnXp ? `\`${locale.statsEmbed.noNextRewards}\`` : `\`${nextRewards}\``, inline: true }] : [])
        ];

        // Sends the message with statistics
        await interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.primary')}`)
            .setTitle(`🥇 ${locale.statsEmbed.title}`)
            .setDescription(await client.functions.utils.parseLocale(locale.statsEmbed.description, { memberTag: member.user.tag }))
            .setThumbnail(member.user.displayAvatarURL())
            .addFields(fields)
        ]});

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
                optionName: 'user',
                type: discord.ApplicationCommandOptionType.User,
                required: false
            }
        ]
    }
};
