// Imports the function to get the accounts that can be removed from an incident
import { getCandidates } from '../../lib/antiRaid/renderCard.js';

// Exports the function to handle the buttons and the filter of the messages of the incidents
export default async (interaction) => {

    // Stores the translations
    const locale = client.locale.handlers.buttons.antiRaid;

    // Function to respond with an error (editing the reply if it was already acknowledged)
    const respondError = async text => {

        // Generates the message of the error
        const payload = { embeds: [ await client.functions.utils.statusEmbed('error', `${text}.`, locale.statusTitles.failed) ], components: [], flags: discord.MessageFlags.Ephemeral };

        // Edits the reply if the interaction was already acknowledged, or replies to it otherwise
        return interaction.deferred || interaction.replied ? interaction.editReply({ ...payload, flags: undefined }) : interaction.reply(payload);
    };

    try {

        // Stores the ID of the incident, the action and its filter (only in the confirmations)
        const [, raidId, action, confirmedFilter] = interaction.customId.split(':');

        // Looks for the incident
        const incident = await client.functions.db.getData('raid', raidId);

        // Responds with an error if it no longer exists
        if (!incident) return await respondError(locale.notFound);

        // Stores the permissions needed for the action (the filter needs any of them)
        const neededPermissions = { filter: ['BanMembers', 'KickMembers'], ban: ['BanMembers'], confirmBan: ['BanMembers'], kick: ['KickMembers'], confirmKick: ['KickMembers'], end: ['BanMembers'] }[action];

        // Aborts if the action does not exist
        if (!neededPermissions) return;

        // Stores whether the member is the owner of the server or a bot manager, who can do everything
        const isManager = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true });

        // Stores whether the member can do the action
        const hasPermission = isManager || neededPermissions.some(permission => interaction.member.permissions.has(permission));

        // Responds with an error if it can not
        if (!hasPermission) return await respondError(locale.noPermission);

        // Depending on the action
        switch (action) {

            // If the filter of the accounts was changed, stores it and updates the message
            case 'filter': {

                // Stores the new filter
                incident.filter = interaction.values[0];

                // Saves the incident
                await incident.save();

                // Updates the message of the incident
                return await interaction.update(await client.functions.antiRaid.renderCard(incident));
            };

            // If the accounts have to be banned or kicked, asks for confirmation, with the accounts of the current filter
            case 'ban':
            case 'kick': {

                // Stores the accounts of the current filter that can be removed
                const candidates = getCandidates(incident);

                // Responds with an error if there are none
                if (candidates.length === 0) return await respondError(locale.noAccounts);

                // Asks for confirmation, with the accounts that will be removed
                return await interaction.reply({ embeds: [ new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                    .setDescription(`⚠️ ${await client.functions.utils.parseLocale(locale.confirm[action], { count: candidates.length, filter: client.locale.lib.antiRaid.card.filterNames[incident.filter] })}`)
                ], components: [ new discord.ActionRowBuilder().addComponents(
                    new discord.ButtonBuilder().setCustomId(`antiRaid:${raidId}:${action === 'ban' ? 'confirmBan' : 'confirmKick'}:${incident.filter}`).setLabel(locale.confirm.buttons[action]).setStyle(discord.ButtonStyle.Danger)
                ) ], flags: discord.MessageFlags.Ephemeral });
            };

            // If the removal was confirmed
            case 'confirmBan':
            case 'confirmKick': {

                // Acknowledges it, as removing many accounts can take a while
                await interaction.update({ embeds: [ new discord.EmbedBuilder().setColor(`${await client.functions.db.getConfig('colors.information')}`).setDescription(`⏳ ${locale.processing}`) ], components: [] });

                // Stores the kind of removal
                const removal = action === 'confirmBan' ? 'ban' : 'kick';

                // Stores the reason of the removal
                const reason = await client.functions.utils.parseLocale(locale.reason, { raidId: raidId, moderatorTag: interaction.user.tag });

                // Stores the accounts of the confirmed filter that can still be removed
                const candidates = getCandidates(incident, confirmedFilter);

                // Stores the accounts that are removed, and the ones that can not be removed
                const removedIds = [], failedIds = [];

                // Creates an array to store the members that are still in the server and can be removed
                const targets = [];

                // For each of the accounts
                for (const entry of candidates) {

                    // Looks for the member
                    const member = await client.functions.utils.fetch('member', entry.userId);

                    // Omits the bots and the members that the moderator or the bot can not sanction (due to the hierarchy), or stores the member otherwise
                    if (member && (member.user.bot || client.functions.moderation.checkHierarchy(interaction.member, member))) failedIds.push(entry.userId);
                    else targets.push({ userId: entry.userId, member: member });
                };

                // Creates the entries of the records cache, so the removals are not recorded one by one (the incident shows them)
                if (!client.loggingCache) client.loggingCache = {};

                // If they have to be banned
                if (removal === 'ban') {

                    // Bans them in blocks of 200, which is the limit of Discord
                    for (let index = 0; index < targets.length; index += 200) {

                        // Stores the IDs of the accounts of the block
                        const block = targets.slice(index, index + 200).map(target => target.userId);

                        // Creates an entry of the records cache for each one
                        for (const userId of block) client.loggingCache[userId] = { action: 'ban', executor: interaction.user.id, reason: reason, quiet: true };
                        try {

                            // Bans the accounts of the block at once
                            const result = await client.baseGuild.bans.bulkCreate(block, { reason: reason });

                            // Stores the banned accounts
                            removedIds.push(...result.bannedUsers);

                            // Stores the accounts that could not be banned
                            failedIds.push(...result.failedUsers);
                        } catch (error) {

                            // Warns through the console
                            logger.warn(`A block of accounts of a wave could not be banned: ${error.message}`);

                            // Stores all the accounts of the block as not banned
                            failedIds.push(...block);
                        };

                        // Deletes the entries of the records cache of the accounts that were not banned
                        for (const userId of block.filter(userId => !removedIds.includes(userId))) delete client.loggingCache[userId];
                    };

                // If they have to be kicked
                } else {

                    // Kicks the ones that are still in the server (the rest already left, so they count as removed)
                    for (const target of targets) {

                        // Counts as removed the accounts that already left
                        if (!target.member) { removedIds.push(target.userId); continue; };

                        // Creates an entry of the records cache for the member
                        client.loggingCache[target.userId] = { action: 'kick', executor: interaction.user.id, reason: reason, quiet: true };
                        try {

                            // Kicks the member
                            await target.member.kick(reason);

                            // Stores the member as kicked
                            removedIds.push(target.userId);
                        } catch (error) {

                            // Deletes the entry of the records cache
                            delete client.loggingCache[target.userId];

                            // Stores the member as not kicked
                            failedIds.push(target.userId);
                        };
                    };
                };

                // Looks for the incident again, with the latest data (as accounts may have joined meanwhile)
                const latest = await client.functions.db.getData('raid', raidId);

                // Stores the removed accounts
                latest.removedIds.push(...removedIds);

                // Records the removal, if any account was removed
                if (removedIds.length > 0) latest.removals.push({ action: removal, moderatorId: interaction.user.id, count: removedIds.length, timestamp: Date.now() });

                // Saves the incident
                await latest.save();

                // Updates the message of the incident
                await client.functions.antiRaid.updateCard(latest);

                // Shows the result
                return await interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed(removedIds.length > 0 ? 'secondaryCorrect' : 'error', `${await client.functions.utils.parseLocale(locale.results[removal], { count: removedIds.length })}${failedIds.length > 0 ? `\n\n${await client.functions.utils.parseLocale(locale.results.failed, { count: failedIds.length })}` : ''}`, removedIds.length > 0 ? locale.statusTitles.removed : locale.statusTitles.failed) ], components: [] });
            };

            // If it has to end
            case 'end': {

                // Responds with an error if the incident has already ended
                if (incident.status !== 'active') return await respondError(locale.alreadyEnded);

                // Acknowledges the button
                await interaction.deferUpdate();

                // Ends the incident
                await client.functions.antiRaid.endIncident(incident, { moderator: interaction.user });

                // Aborts
                return;
            };
        };

    } catch (error) {

        // Shows the error through the console
        logger.error(error.stack);

        // Responds with an error message, if possible
        await respondError(locale.error).catch(() => null);
    };
};
