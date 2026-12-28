// Exports the event management function
export default async (member, locale) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (member.guild.id !== client.baseGuild.id) return;

        // Deletes the warning for having a forbidden name, if the member had one
        await client.functions.db.delData('nameWarning', member.id);

        // Deletes the suggestions in voting of the member, if it is configured (without stopping the rest if it fails)
        await client.functions.suggestions.handleLeave(member.id).catch(error => logger.error(error.stack));

        // Removes the member from the giveaways, taking from it the prizes that it has not claimed yet (without stopping the rest if it fails)
        await client.functions.giveaways.handleLeave(member.id).catch(error => logger.error(error.stack));

        // Stores the records cache of the member, if it exists
        const loggingCache = (client.loggingCache && client.loggingCache[member.id]) ? client.loggingCache[member.id] : null;

        // Stores whether the member was kicked by the bot, based on the records cache
        const kickedByTheBot = loggingCache && loggingCache.action === 'kick';

        // Stores whether the member was banned by the bot, based on the records cache
        const bannedByTheBot = loggingCache && loggingCache.action.includes('ban');

        // Stores whether the bot can read the audit registry
        const canViewAuditLog = !await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['ViewAuditLog']);

        // Stores the kick of the member from the audit registry, if it happened less than 10 seconds ago
        let kickLog = null;

        // If the bot did not kick the member, and can read the audit registry
        if (!kickedByTheBot && canViewAuditLog) {

            // Looks for the kick of the member among the last kicks of the audit registry (trying again after a moment if it is not found, as the entry can take a little to appear)
            for (let attempt = 0; attempt < 2 && !kickLog; attempt++) {

                // Waits a moment before trying again
                if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 1500));

                // Looks for the last kicks in the audit registry
                const fetchedLogs = await member.guild.fetchAuditLogs({
                    limit: 5,
                    type: discord.AuditLogEvent.MemberKick
                });

                // Stores the kick of the member, if there is a recent one
                kickLog = fetchedLogs.entries.find(entry => entry.target && entry.target.id === member.id && entry.createdTimestamp > (Date.now() - 10000)) || null;
            };
        };

        // If the bot kicked the member, or a kick of the member was found
        if (kickedByTheBot || kickLog) {

            // If the kicked member was a bot
            if (member.user.bot) {

                // Sends a record to the records channel, unless the kick went to the bot himself
                if (member.user.id !== client.user.id) await client.functions.managers.sendLog('kickedBot', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                    .setTitle(`📑 ${locale.botLoggingEmbed.title}`)
                    .setDescription(await client.functions.utils.parseLocale(locale.botLoggingEmbed.description, { memberTag: member.user.tag }))
                );

            // If it was a member
            } else {

                // Stores the executor, from the records cache if the bot kicked the member, or from the kick log otherwise
                const executor = kickedByTheBot ? await client.users.fetch(loggingCache.executor) : kickLog.executor;

                // Stores the reason, from the same place
                const reason = kickedByTheBot ? loggingCache.reason : kickLog.reason;

                // Sends a record to the records channel, unless the kick must not be recorded one by one (like the ones of the accounts of a wave, which are shown by the wave)
                if (!(kickedByTheBot && loggingCache.quiet)) await client.functions.managers.sendLog('kickedMember', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.error')}`)
                    .setAuthor({ name: await client.functions.utils.parseLocale(locale.loggingEmbed.author, { memberTag: member.user.tag }), iconURL: member.user.displayAvatarURL() })
                    .addFields(
                        { name: locale.loggingEmbed.memberId, value: member.id, inline: true },
                        { name: locale.loggingEmbed.moderator, value: executor ? executor.tag : locale.loggingEmbed.unknownModerator, inline: true },
                        { name: locale.loggingEmbed.reason, value: reason ? reason : locale.loggingEmbed.undefinedReason, inline: true }
                    )
                );
            };

            // Deletes the member's records cache, if the bot kicked the member
            if (kickedByTheBot) delete client.loggingCache[member.id];

        } else { // If a kick was not found

            // Stores whether the member was banned (in that case, the "guildBanAdd" event sends the ban record)
            let banned = bannedByTheBot;

            // If the bot did not ban the member
            if (!banned) {

                // If the bot can see the bans of the guild
                if (!await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['BanMembers'])) {

                    // Checks if the member is banned
                    banned = !!await member.guild.bans.fetch({ user: member.id, force: true }).catch(() => null);

                // If the bot can read the audit registry
                } else if (canViewAuditLog) {

                    // Looks for the last ban in the audit registry
                    const fetchedBans = await member.guild.fetchAuditLogs({
                        limit: 1,
                        type: discord.AuditLogEvent.MemberBanAdd
                    });

                    // Stores the first search result
                    const banLog = fetchedBans.entries.first();

                    // Stores the member as banned if a ban was found in the first result and less than 5 seconds have passed
                    banned = !!banLog && Date.now() <= (banLog.createdTimestamp + 5000);
                };
            };

            // If the member was not banned (because it was neither a kick nor a ban)
            if (!banned) {

                // Sends a record to the welcome/farewell channel
                await client.functions.managers.sendLog('memberLeaved', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                    .setThumbnail(member.user.displayAvatarURL())
                    .setAuthor({ name: locale.goodbyeEmbed.author, iconURL: 'attachment://out.png' })
                    .setDescription(await client.functions.utils.parseLocale(locale.goodbyeEmbed.description, { memberTag: member.user.tag }))
                    .addFields(
                        { name: `🆔 ${locale.goodbyeEmbed.memberId}`, value: member.user.id, inline: true },
                        { name: `📆 ${locale.goodbyeEmbed.antiquity}`, value: `\`${await client.functions.utils.msToTime(Date.now() - member.joinedTimestamp)}\``, inline: true }
                    ), ['./assets/images/out.png']);
            };
        };

        // Stores the members that have not accepted the rules yet
        const pendingMembers = await client.functions.db.getConfig('welcomes.pendingMembers') || [];

        // Removes the member from them, if it had not accepted the rules
        if (pendingMembers.includes(member.id)) await client.functions.db.setConfig('welcomes.pendingMembers', pendingMembers.filter(memberId => memberId !== member.id));

        // Stores the statistics to reset of the members who leave, which are the experience and the level, and the sent messages and the voice time if they are not preserved
        const statisticsToReset = [
            ...(await client.functions.db.getConfig('leveling.preserveExperience') ? [] : ['experience', 'level']),
            ...(await client.functions.db.getConfig('leveling.preserveStats') ? [] : ['aproxVoiceTime', 'messagesCount'])
        ];

        // Resets them, if any (keeping the warnings history)
        if (statisticsToReset.length > 0) await client.functions.leveling.resetStats(member.id, statisticsToReset);

    } catch (error) {

        // Ignores if it was the bot himself who was kicked
        if (member.user.id === client.user.id) return;

        // Executes the error handler
        await client.functions.managers.eventError(error, 'guildMemberRemove');
    };
};
