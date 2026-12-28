// Function to apply the changes made to a scheduled or running giveaway, which updates its message and its event of the server (if it has them) and records it
export default async (giveaway, { moderator = client.user } = {}) => {

    // Updates its message at once, if it has one
    if (giveaway.messageId) await client.functions.giveaways.updateMessage(giveaway.giveawayId, { immediate: true });

    // If it has an event of the server
    if (giveaway.eventId) {

        // Stores the link to its message
        const url = `https://discord.com/channels/${client.baseGuild.id}/${giveaway.channelId}/${giveaway.messageId}`;

        // Updates the name, the description and the end of the event (ignoring the errors, as it can be already deleted)
        await client.baseGuild.scheduledEvents.edit(giveaway.eventId, {
            name: client.functions.utils.truncate(`🎉 ${giveaway.prize}`, 100),
            description: client.functions.utils.truncate(`${giveaway.description ? `${giveaway.description}\n\n` : ''}${await client.functions.utils.parseLocale(client.locale.lib.giveaways.createEvent.howToTakePart, { url: url })}`, 1000),
            scheduledEndTime: new Date(giveaway.endTimestamp)
        }).catch(error => logger.warn(`The event of the giveaway ${giveaway.giveawayId} could not be updated: ${error.message}`));
    };

    // Records it
    await client.functions.giveaways.logEvent(giveaway, 'edited', { moderator: moderator });
};
