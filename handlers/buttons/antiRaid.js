// Imports the function to get the accounts that can be removed from an incident
import { getCandidates } from '../../lib/antiRaid/renderCard.js';

// Exports the function to handle the buttons and the filter of the messages of the incidents
export default async (interaction) => {

    // Stores the translations
    const locale = client.locale.handlers.buttons.antiRaid;

    // Function to respond with an error (editing the reply if it was already acknowledged)
    const respondError = async text => {
        const payload = { embeds: [ new discord.EmbedBuilder().setColor(`${await client.functions.db.getConfig('colors.error')}`).setDescription(`${client.customEmojis.redTick} ${text}.`) ], components: [], flags: discord.MessageFlags.Ephemeral };
        return interaction.deferred || interaction.replied ? interaction.editReply({ ...payload, flags: undefined }) : interaction.reply(payload);
    };

    try {

        // Stores the incident, the action and its filter (only in the confirmations)
        const [, raidId, action, confirmedFilter] = interaction.customId.split(':');
        const incident = await client.functions.db.getData('raid', raidId);
        if (!incident) return await respondError(locale.notFound);

        // Stores the permissions needed for each action (the filter needs any of them, and the owner and the bot managers can do everything)
        const neededPermissions = { filter: ['BanMembers', 'KickMembers'], ban: ['BanMembers'], confirmBan: ['BanMembers'], kick: ['KickMembers'], confirmKick: ['KickMembers'], end: ['BanMembers'] }[action];
        if (!neededPermissions) return;
        const isManager = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true });
        const hasPermission = isManager || neededPermissions.some(permission => interaction.member.permissions.has(permission));
        if (!hasPermission) return await respondError(locale.noPermission);

        // Depending on the action
        switch (action) {

            // If the filter of the accounts was changed, stores it and updates the message
            case 'filter': {
                incident.filter = interaction.values[0];
                await incident.save();
                return await interaction.update(await client.functions.antiRaid.renderCard(incident));
            };

            // If the accounts have to be banned or kicked, asks for confirmation, with the accounts of the current filter
            case 'ban':
            case 'kick': {
                const candidates = getCandidates(incident);
                if (candidates.length === 0) return await respondError(locale.noAccounts);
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

                // Stores the kind of removal, its reason, and the accounts of the confirmed filter that can still be removed
                const removal = action === 'confirmBan' ? 'ban' : 'kick';
                const reason = await client.functions.utils.parseLocale(locale.reason, { raidId: raidId, moderatorTag: interaction.user.tag });
                const candidates = getCandidates(incident, confirmedFilter);

                // Stores the accounts that are removed, and the ones that can not be removed
                const removedIds = [], failedIds = [];

                // Stores the members that are still in the server, and omits the ones that the moderator or the bot can not sanction (due to the hierarchy), and the owner
                const targets = [];
                for (const entry of candidates) {
                    const member = await client.functions.utils.fetch('member', entry.userId);
                    if (member && (member.user.bot || client.functions.moderation.checkHierarchy(interaction.member, member))) failedIds.push(entry.userId);
                    else targets.push({ userId: entry.userId, member: member });
                };

                // Creates the entries of the records cache, so the removals are not recorded one by one (the incident shows them)
                if (!client.loggingCache) client.loggingCache = {};

                // If they have to be banned
                if (removal === 'ban') {

                    // Bans them in blocks of 200, which is the limit of Discord
                    for (let index = 0; index < targets.length; index += 200) {
                        const block = targets.slice(index, index + 200).map(target => target.userId);
                        for (const userId of block) client.loggingCache[userId] = { action: 'ban', executor: interaction.user.id, reason: reason, quiet: true };
                        try {
                            const result = await client.baseGuild.bans.bulkCreate(block, { reason: reason });
                            removedIds.push(...result.bannedUsers);
                            failedIds.push(...result.failedUsers);
                        } catch (error) {
                            logger.warn(`A block of accounts of a wave could not be banned: ${error.message}`);
                            failedIds.push(...block);
                        };
                        for (const userId of block.filter(userId => !removedIds.includes(userId))) delete client.loggingCache[userId];
                    };

                // If they have to be kicked
                } else {

                    // Kicks the ones that are still in the server (the rest already left, so they count as removed)
                    for (const target of targets) {
                        if (!target.member) { removedIds.push(target.userId); continue; };
                        client.loggingCache[target.userId] = { action: 'kick', executor: interaction.user.id, reason: reason, quiet: true };
                        try {
                            await target.member.kick(reason);
                            removedIds.push(target.userId);
                        } catch (error) {
                            delete client.loggingCache[target.userId];
                            failedIds.push(target.userId);
                        };
                    };
                };

                // Stores the removal in the incident (with the latest data, as accounts may have joined meanwhile), and updates its message
                const latest = await client.functions.db.getData('raid', raidId);
                latest.removedIds.push(...removedIds);
                if (removedIds.length > 0) latest.removals.push({ action: removal, moderatorId: interaction.user.id, count: removedIds.length, timestamp: Date.now() });
                await latest.save();
                await client.functions.antiRaid.updateCard(latest);

                // Shows the result
                return await interaction.editReply({ embeds: [ new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig(removedIds.length > 0 ? 'colors.secondaryCorrect' : 'colors.error')}`)
                    .setDescription(`${removedIds.length > 0 ? client.customEmojis.greenTick : client.customEmojis.redTick} ${await client.functions.utils.parseLocale(locale.results[removal], { count: removedIds.length })}${failedIds.length > 0 ? `\n${await client.functions.utils.parseLocale(locale.results.failed, { count: failedIds.length })}` : ''}`)
                ], components: [] });
            };

            // If it has to end
            case 'end': {
                if (incident.status !== 'active') return await respondError(locale.alreadyEnded);
                await interaction.deferUpdate();
                await client.functions.antiRaid.endIncident(incident, { moderator: interaction.user });
                return;
            };
        };

    } catch (error) {

        // Shows the error through the console, and responds with an error message (if possible)
        logger.error(error.stack);
        await respondError(locale.error).catch(() => null);
    };
};
