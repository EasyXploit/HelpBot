// Exports the event management function
export default async (oldMember, newMember, locale) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (oldMember.guild.id !== client.baseGuild.id) return;

        // If the member has passed the verification screen
        if (oldMember.pending && !newMember.pending) {

            // Stores the members that have not accepted the rules yet
            const pendingMembers = await client.functions.db.getConfig('welcomes.pendingMembers') || [];

            // Removes the member from them, as it has accepted the rules
            if (pendingMembers.includes(newMember.id)) await client.functions.db.setConfig('welcomes.pendingMembers', pendingMembers.filter(memberId => memberId !== newMember.id));

            // Restores the reward roles of the member (if it returns to the guild)
            await client.functions.leveling.restoreRewards(newMember);

            // Stores the new members management mode
            const newMemberMode = await client.functions.db.getConfig('welcomes.newMemberMode');

            // Executes the new members manager (if applicable)
            if (newMemberMode === 1) await client.functions.managers.newMember(newMember);
        };

        // If the nickname of the member has changed, and the names have to be checked (which is part of the automatic moderation)
        if (oldMember.nickname !== newMember.nickname && await client.functions.db.getConfig('system.modules.moderation') && await client.functions.db.getConfig('moderation.automodEnabled') && await client.functions.db.getConfig('moderation.kickOnBadUsername')) {

            // Checks the name of the member, and aborts if it was kicked
            if (!await client.functions.moderation.checkUsername(newMember)) return;
        };

        // If the member has been timeouted or untimeouted
        if (oldMember.communicationDisabledUntilTimestamp !== newMember.communicationDisabledUntilTimestamp) {

            // Removes it from the running giveaways, if it has been timed out (without stopping the rest if it fails)
            if (newMember.communicationDisabledUntilTimestamp && newMember.communicationDisabledUntilTimestamp > Date.now()) await client.functions.giveaways.handleSanction(newMember).catch(error => logger.error(error.stack));

            // Stores the timeout expiration
            let expiration = newMember.communicationDisabledUntilTimestamp;

            // Generates variables to store the embeds fields
            let executor = null, reason = null;

            // If the bot can read the audit registry
            if (!await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['ViewAuditLog'])) {

                // Looks for the last member updates in the audit registry
                const fetchedLogs = await newMember.guild.fetchAuditLogs({
                    limit: 5,
                    type: discord.AuditLogEvent.MemberUpdate
                });

                // Stores the last timeout change of the member, if less than 5 seconds have passed
                const timeoutLog = fetchedLogs.entries.find(entry => entry.target && entry.target.id === newMember.id && entry.createdTimestamp > (Date.now() - 5000) && entry.changes.some(change => change.key === 'communication_disabled_until'));

                // If a timeout change was found
                if (timeoutLog) {

                    // Updates the executor
                    executor = timeoutLog.executor;

                    // Updates the reason
                    reason = timeoutLog.reason;
                };
            };

            // Stores the timeouted or untimeouted user's records cache, if it exists
            const loggingCache = (client.loggingCache && client.loggingCache[newMember.id]) ? client.loggingCache[newMember.id] : null;

            // Stores whether it must not be recorded nor notified (like the timeouts of the accounts of a wave, which are shown by the wave)
            const quiet = !!(loggingCache && loggingCache.quiet);

            // If it is a timeouted or untimeouted user cache
            if (loggingCache && loggingCache.action.includes('timeout')) {

                // Stores the correct moderator (the member who used the command, as the audit log shows the bot)
                executor = await client.users.fetch(loggingCache.executor);

                // Stores the formatted reason
                reason = loggingCache.reason;

                // Deletes the member records cache
                delete client.loggingCache[newMember.id];
            };

            // Stores the moderation module status (to notify the member)
            const moderationModuleEnabled = await client.functions.db.getConfig('system.modules.moderation');

            // If it has been timeouted
            if (newMember.communicationDisabledUntilTimestamp && newMember.communicationDisabledUntilTimestamp > Date.now()) {

                // Stores the member's timeout registered in the database (the timeouts made by the bot are registered before applying them)
                const memberTimeout = await client.functions.db.getData('timeout', newMember.id);

                // Stores the previous expiration, if the member was already isolated, so its timeout was modified (the bot stores it in the records cache, as it has already updated the database, and for the rest it is taken from the previous state of the member, or from the database)
                const previousExpiration = loggingCache && loggingCache.action.includes('timeout')
                    ? loggingCache.previousExpiration || null
                    : (oldMember.communicationDisabledUntilTimestamp > Date.now() ? oldMember.communicationDisabledUntilTimestamp : null) || (memberTimeout && memberTimeout.untilTimestamp > Date.now() && memberTimeout.untilTimestamp !== expiration ? memberTimeout.untilTimestamp : null);

                // Stores the text of the new expiration
                const expirationText = `<t:${Math.round(new Date(parseInt(expiration)) / 1000)}:R>`;

                // Function to generate the fields of the expiration, which show the previous and the new expiration, and the change, if the timeout was modified
                const expirationFields = (embedLocale) => previousExpiration ? [
                    { name: embedLocale.previousExpiration, value: `<t:${Math.round(previousExpiration / 1000)}:R>`, inline: true },
                    { name: embedLocale.newExpiration, value: expirationText, inline: true },
                    { name: embedLocale.change, value: `\`${expiration >= previousExpiration ? '+' : '-'}${client.functions.utils.formatDuration(Math.abs(expiration - previousExpiration))}\``, inline: true }
                ] : [{ name: embedLocale.expiration, value: expirationText, inline: true }];

                // If the timeout is registered, updates its expiration (in case it was changed)
                if (memberTimeout) {

                    // Updates its expiration, if it was changed
                    if (memberTimeout.untilTimestamp !== expiration) await client.functions.db.setData('timeout', newMember.id, { untilTimestamp: expiration });

                // If it was made outside the bot (for example, from Discord), registers it, so it is not removed if the member leaves and returns, and its expiration is recorded
                } else {

                    // Registers the timeout
                    await client.functions.db.genData('timeout', {
                        userId: newMember.id,
                        moderatorId: executor ? executor.id : client.user.id,
                        untilTimestamp: expiration
                    });
                };

                // Sends a message to the records channel (a different one if the timeout was modified), unless it is quiet
                if (!quiet) await client.functions.managers.sendLog('timeoutedMember', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig(previousExpiration ? 'colors.warning' : 'colors.error')}`)
                    .setAuthor({ name: await client.functions.utils.parseLocale(previousExpiration ? locale.communicationDisabled.loggingEmbed.modifiedAuthor : locale.communicationDisabled.loggingEmbed.author, { memberTag: newMember.user.tag }), iconURL: newMember.user.displayAvatarURL() })
                    .addFields(
                        { name: locale.communicationDisabled.loggingEmbed.memberId, value: newMember.id, inline: true },
                        { name: locale.communicationDisabled.loggingEmbed.moderator, value: executor ? executor.tag : locale.communicationDisabled.loggingEmbed.unknownModerator, inline: true },
                        { name: locale.communicationDisabled.loggingEmbed.reason, value: reason || locale.communicationDisabled.loggingEmbed.undefinedReason, inline: true },
                        ...expirationFields(locale.communicationDisabled.loggingEmbed)
                    )
                );

                // If the moderation module is enabled and it is not quiet, notifies the member
                if (moderationModuleEnabled && !quiet) {

                    try {

                        // Sends a notification to the member (a different one if the timeout was modified)
                        await newMember.send({ embeds: [ new discord.EmbedBuilder()
                            .setColor(`${await client.functions.db.getConfig(previousExpiration ? 'colors.warning' : 'colors.error')}`)
                            .setAuthor({ name: previousExpiration ? locale.communicationDisabled.privateEmbed.modifiedAuthor : locale.communicationDisabled.privateEmbed.author, iconURL: newMember.guild.iconURL({ dynamic: true}) })
                            .setDescription(await client.functions.utils.parseLocale(previousExpiration ? locale.communicationDisabled.privateEmbed.modifiedDescription : locale.communicationDisabled.privateEmbed.description, { member: newMember, guildName: newMember.guild.name }))
                            .addFields(
                                { name: locale.communicationDisabled.privateEmbed.moderator, value: executor ? await client.functions.moderation.getModeratorName(executor) : locale.communicationDisabled.loggingEmbed.unknownModerator, inline: true },
                                { name: locale.communicationDisabled.privateEmbed.reason, value: reason || locale.communicationDisabled.privateEmbed.undefinedReason, inline: true },
                                ...expirationFields(locale.communicationDisabled.privateEmbed)
                            )
                        ]});

                    } catch (error) {

                        // Handles the errors that occur when a private message cannot be delivered
                        if (error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot was unable to deliver a "timeouted log" message to @${newMember.user.username} (${newMember.id}) due to an API restriction`);
                        else logger.error(error.stack);
                    };
                };

            // If it has been untimeouted
            } else {

                // Stores the member's timeout
                const memberTimeout = await client.functions.db.getData('timeout', newMember.id);

                // If the timeout was registered in the database
                if (memberTimeout) {

                    // Deletes the database entry
                    await client.functions.db.delData('timeout', newMember.id);
                };

                // Sends a message to the records channel
                await client.functions.managers.sendLog('untimeoutedMember', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                    .setAuthor({ name: await client.functions.utils.parseLocale(locale.communicationEnabled.loggingEmbed.author, { userTag: newMember.user.tag }), iconURL: newMember.user.displayAvatarURL()})
                    .addFields(
                        { name: locale.communicationEnabled.loggingEmbed.memberId, value: newMember.id.toString(), inline: true },
                        { name: locale.communicationEnabled.loggingEmbed.moderator, value: executor ? executor.tag : locale.communicationEnabled.loggingEmbed.unknownModerator, inline: true },
                        { name: locale.communicationEnabled.loggingEmbed.reason, value: reason || locale.communicationEnabled.loggingEmbed.undefinedReason, inline: true }
                    )
                );

                // If the moderation module is enabled, notifies the member
                if (moderationModuleEnabled) {

                    try {

                        // Sends a notification to the member
                        await newMember.send({ embeds: [ new discord.EmbedBuilder()
                            .setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                            .setAuthor({ name: locale.communicationEnabled.privateEmbed.author, iconURL: newMember.guild.iconURL({ dynamic: true}) })
                            .setDescription(await client.functions.utils.parseLocale(locale.communicationEnabled.privateEmbed.description, { member: newMember, guildName: newMember.guild.name }))
                            .addFields(
                                { name: locale.communicationEnabled.privateEmbed.moderator, value: executor ? await client.functions.moderation.getModeratorName(executor) : locale.communicationEnabled.privateEmbed.unknownModerator, inline: true },
                                { name: locale.communicationEnabled.privateEmbed.reason, value: reason || locale.communicationEnabled.privateEmbed.undefinedReason, inline: true }
                            )
                        ]});

                    } catch (error) {

                        // Handles the errors that occur when a private message cannot be delivered
                        if (error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot was unable to deliver a "untimeouted log" message to @${newMember.user.username} (${newMember.id}) due to an API restriction`);
                        else logger.error(error.stack);
                    };
                };
            };
        };

    } catch (error) {

        // Invokes the error handler
        await client.functions.managers.eventError(error, 'guildMemberUpdate');
    };
};
