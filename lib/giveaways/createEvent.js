// Function to create the scheduled event of the server of a giveaway, which is shown as an event in progress until the giveaway ends, with how to take part in it and a link to its message
// Returns whether it could be created (it needs the bot to be able to create and manage events)
export default async (giveaway, messageUrl) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.createEvent;

    // Returns that it could not be created, if the bot can not create and manage events
    if (await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['CreateEvents', 'ManageEvents'])) return false;

    try {

        // Creates the event, starting in a few seconds (as Discord only allows creating them in the future), and ending with the giveaway
        const event = await client.baseGuild.scheduledEvents.create({
            name: client.functions.utils.truncate(`🎉 ${giveaway.prize}`, 100),
            description: client.functions.utils.truncate(`${giveaway.description ? `${giveaway.description}\n\n` : ''}${await client.functions.utils.parseLocale(locale.howToTakePart, { url: messageUrl })}`, 1000),
            scheduledStartTime: new Date(Date.now() + 10000),
            scheduledEndTime: new Date(giveaway.endTimestamp),
            privacyLevel: discord.GuildScheduledEventPrivacyLevel.GuildOnly,
            entityType: discord.GuildScheduledEventEntityType.External,
            entityMetadata: { location: client.functions.utils.truncate(messageUrl, 100) }
        });

        // Starts it, so it is shown as an event in progress
        await event.setStatus(discord.GuildScheduledEventStatus.Active);

        // Stores the event in the giveaway
        await client.functions.db.setData('giveaway', giveaway.giveawayId, { eventId: event.id });

        // Returns that it was created
        return true;

    } catch (error) {

        // Warns about the error
        logger.warn(`The event of the giveaway ${giveaway.giveawayId} could not be created: ${error.message}`);

        // Returns that it could not be created
        return false;
    };
};
