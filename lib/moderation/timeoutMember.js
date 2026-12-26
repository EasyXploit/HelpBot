// Function to temporarily isolate a member, which returns whether the member was already isolated, so its timeout was modified (the "guildMemberUpdate" event sends the record and notifies the member, unless "quiet" is true)
export default async (member, { moderator, duration, reason, quiet = false }) => {

    // Stores the translations of the timeout command
    const locale = client.locale.handlers.commands.chatCommands.timeout;

    // Stores the final reason
    const finalReason = reason || locale.undefinedReason;

    // Stores the moment in which the timeout expires
    const untilTimestamp = Date.now() + duration;

    // Stores the moment in which the current timeout expires, if the member is already isolated
    const previousExpiration = member.communicationDisabledUntilTimestamp && member.communicationDisabledUntilTimestamp > Date.now() ? member.communicationDisabledUntilTimestamp : null;

    // Keeps the timeout in the database (updating the previous one, if the member had one)
    if (await client.functions.db.getData('timeout', member.id)) await client.functions.db.setData('timeout', member.id, { moderatorId: moderator.id, untilTimestamp: untilTimestamp });
    else await client.functions.db.genData('timeout', { userId: member.id, moderatorId: moderator.id, untilTimestamp: untilTimestamp });

    // Makes sure that the records cache exists
    if (!client.loggingCache) client.loggingCache = {};

    // Creates an entry in the records cache, so the record shows the moderator, the reason and the previous expiration (if the timeout is modified)
    client.loggingCache[member.id] = { action: 'timeout', executor: moderator.id, reason: finalReason, previousExpiration: previousExpiration, quiet: quiet };

    try {

        // Disables the communication of the member on the server
        await member.disableCommunicationUntil(untilTimestamp, finalReason);

    } catch (error) {

        // Deletes the entry of the records cache, as the member was not isolated
        delete client.loggingCache[member.id];

        // Throws the error
        throw error;
    };

    // Returns whether the timeout was modified
    return !!previousExpiration;
};
