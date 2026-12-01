// Stores the members whose name is being checked, so they are not checked twice at once (for example, by the interval and when they change their nickname)
const checkingMembers = new Set();

// Stores the time after the deadline of a warning from which it is considered outdated (for example, if the check was disabled or the bot was offline), so it is renewed instead of kicking the member
const outdatedWarningTime = 600000;

// Function to check the names of the members, which returns "false" if the member was kicked
export default async (member) => {

    // Omits the member if its name is already being checked
    if (checkingMembers.has(member.id)) return true;

    try {

        // Checks the name of the member
        checkingMembers.add(member.id);
        return await checkMember(member);

    } finally {

        // Allows to check the member again
        checkingMembers.delete(member.id);
    };
};

// Function to check the name of a member, which returns "false" if the member was kicked
async function checkMember(member) {

    // Stores the translations
    const locale = client.locale.lib.moderation.checkUsername;

    // Omits the bots and the owner of the server
    if (member.user.bot || member.id === member.guild.ownerId) return true;

    // Stores the settings of the moderation module
    const moderationConfig = await client.functions.db.getConfig('moderation');

    // Stores the prohibited words lists (in lowercase, and without empty words)
    const forbiddenNames = (moderationConfig.newMemberForbiddenNames || []).map(word => word.trim().toLowerCase()).filter(word => word.length > 0);
    const bannedWords = moderationConfig.includeBannedWords ? (moderationConfig.bannedWords || []).map(word => word.trim().toLowerCase()).filter(word => word.length > 0) : [];
    const prohibitedWords = [...forbiddenNames, ...bannedWords];

    // Function to check if a name contains any prohibited word
    const isForbidden = name => !!name && prohibitedWords.some(word => name.toLowerCase().includes(word));

    // Checks the nickname of the member, and its username and display name (only if they have to be checked too)
    let nicknameIsForbidden = isForbidden(member.nickname);
    const forbiddenAccountName = moderationConfig.badUsernameScope === 'all' ? [member.user.username, member.user.globalName].find(isForbidden) : null;
    const accountNameIsForbidden = !!forbiddenAccountName;

    // If the nickname is forbidden, and it has to be removed instead of sanctioning the member
    if (nicknameIsForbidden && moderationConfig.resetBadNicknames) {

        // Checks if the bot is missing permissions, or cannot change the nickname of the member (due to the hierarchy)
        const missingPermissions = await client.functions.utils.missingPermissions(null, member.guild.members.me, ['ManageNicknames'], true);

        // If the bot cannot remove the nickname, warns through the console
        if (missingPermissions || !member.manageable) {
            logger.warn(`Cannot remove the nickname of the member ${member.user.tag} (${member.id}) due to a bad nickname. ${missingPermissions ? `The bot must have the following permissions on the server: ${missingPermissions}` : 'The member is above the bot in the hierarchy'}`);

        } else {

            try {

                // Removes the nickname, so the member shows its normal name
                const removedNickname = member.nickname;
                await member.setNickname(null, locale.resetNicknameReason);
                nicknameIsForbidden = false;

                // Sends a message to the records channel
                await client.functions.managers.sendLog('nicknameReset', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                    .setAuthor({ name: await client.functions.utils.parseLocale(locale.loggingEmbed.nicknameResetAuthor, { memberTag: member.user.tag }), iconURL: member.user.displayAvatarURL() })
                    .addFields(
                        { name: locale.loggingEmbed.memberId, value: member.id, inline: true },
                        { name: locale.loggingEmbed.removedNickname, value: removedNickname, inline: true }
                    )
                );

                // Alerts to the member that its nickname has been removed
                await notifyMember(member, 'nicknameReset', 'warning', locale.nicknameResetEmbed);

            } catch (error) {

                // Warns through the console
                logger.warn(`Cannot remove the nickname of the member ${member.user.tag} (${member.id}) due to a bad nickname: ${error.message}`);
            };
        };
    };

    // If no name is forbidden (anymore)
    if (!nicknameIsForbidden && !accountNameIsForbidden) {

        // Deletes the warning of the member, if it had one, and returns a validated state
        if (moderationConfig.badUsernameAction === 'warn' && await client.functions.db.getData('nameWarning', member.id)) await client.functions.db.delData('nameWarning', member.id);
        return true;
    };

    // Omits the members that the bot cannot kick (due to the hierarchy), as they cannot be sanctioned
    if (!member.kickable) return true;

    // Checks if the bot is missing permissions
    const missingPermissions = await client.functions.utils.missingPermissions(null, member.guild.members.me, ['KickMembers'], true);

    // If missed permissions
    if (missingPermissions) {

        // Warns through the console that there are no permissions
        logger.warn(`Cannot kick the member ${member.user.tag} (${member.id}) due to a bad username. The bot must have the following permissions on the server: ${missingPermissions}`);

        // Returns a validated state
        return true;
    };

    // If the member has to be warned before being kicked
    if (moderationConfig.badUsernameAction === 'warn') {

        // Stores the warning of the member, if it already has one
        const nameWarning = await client.functions.db.getData('nameWarning', member.id);

        // If the member has not been warned yet, or its warning is outdated
        if (!nameWarning || Date.now() > nameWarning.deadline + outdatedWarningTime) {

            // Registers the warning (replacing the outdated one, if any), with the time limit to change the name
            const deadline = Date.now() + moderationConfig.badUsernameWarningTime;
            if (nameWarning) await client.functions.db.setData('nameWarning', member.id, { deadline: deadline });
            else await client.functions.db.genData('nameWarning', { userId: member.id, deadline: deadline });

            // Sends a message to the records channel
            await client.functions.managers.sendLog('nameWarning', 'embed', new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                .setAuthor({ name: await client.functions.utils.parseLocale(locale.loggingEmbed.nameWarningAuthor, { memberTag: member.user.tag }), iconURL: member.user.displayAvatarURL() })
                .addFields(
                    { name: locale.loggingEmbed.memberId, value: member.id, inline: true },
                    { name: locale.loggingEmbed.forbiddenName, value: nicknameIsForbidden ? member.nickname : forbiddenAccountName, inline: true },
                    { name: locale.loggingEmbed.deadline, value: `<t:${Math.round(deadline / 1000)}:R>`, inline: true }
                )
            );

            // Alerts to the member that it has to change its name
            await notifyMember(member, 'nameWarning', 'warning', locale.warningEmbed, { name: locale.warningEmbed.deadline, value: `<t:${Math.round(deadline / 1000)}:R>`, inline: true });

            // Returns a validated state, as the member has time to change its name
            return true;
        };

        // Returns a validated state if the member still has time to change its name
        if (Date.now() < nameWarning.deadline) return true;
    };

    // If there is no records cache
    if (!client.loggingCache) client.loggingCache = {};

    // Creates a new entry in the records cache
    client.loggingCache[member.id] = {
        action: 'kick',
        executor: client.user.id,
        reason: locale.kickReason
    };

    // Alerts to the member that has been kicked
    await notifyMember(member, 'kick', 'secondaryError', locale.privateEmbed);

    try {

        // The member is kicked
        await member.kick(locale.kickReason);

    } catch (error) {

        // Deletes the entry of the records cache, as the member was not kicked
        delete client.loggingCache[member.id];

        // Warns through the console, and returns a validated state
        logger.warn(`Cannot kick the member ${member.user.tag} (${member.id}) due to a bad username: ${error.message}`);
        return true;
    };

    // Deletes the warning of the member, if it had one
    if (moderationConfig.badUsernameAction === 'warn') await client.functions.db.delData('nameWarning', member.id);

    // Returns "false"
    return false;
};

// Function to send a private message to the member, with the given translations and an additional field (if provided)
async function notifyMember(member, logName, color, embedLocale, extraField) {

    try {

        // Generates the fields of the message
        const fields = [
            { name: embedLocale.moderator, value: `${client.user}`, inline: true },
            { name: embedLocale.reasonTitle, value: `${embedLocale.reasonDescription}.`, inline: true }
        ];
        if (extraField) fields.push(extraField);

        // Sends the message to the member
        await member.user.send({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig(`colors.${color}`)}`)
            .setAuthor({ name: embedLocale.author, iconURL: member.guild.iconURL({dynamic: true}) })
            .setDescription(`${await client.functions.utils.parseLocale(embedLocale.description, { member: member, guildName: member.guild.name })}.`)
            .addFields(fields)
        ]});

    } catch (error) {

        // Handles the errors that occur when a private message cannot be delivered
        if (error.toString().includes('Cannot send messages to this user')) logger.warn(`The bot was unable to deliver a "${logName}" message to @${member.user.username} (${member.id}) due to an API restriction`);
        else logger.error(error.stack);
    };
};
