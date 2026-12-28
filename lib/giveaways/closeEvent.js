// Function to end the scheduled event of the server of a giveaway, if it has one, when the giveaway ends or is cancelled
export default async (giveaway) => {

    // Aborts if the giveaway has no event
    if (!giveaway.eventId) return;

    // Looks for the event (ignoring the error, as it can be already deleted)
    const event = await client.baseGuild.scheduledEvents.fetch(giveaway.eventId).catch(() => null);

    // Aborts if it no longer exists
    if (!event) return;

    // Ends it if it is in progress, or deletes it if it has not started yet (as Discord only allows ending the events in progress)
    if (event.isActive()) await event.setStatus(discord.GuildScheduledEventStatus.Completed).catch(error => logger.warn(`The event of the giveaway ${giveaway.giveawayId} could not be ended: ${error.message}`));
    else if (event.isScheduled()) await event.delete().catch(error => logger.warn(`The event of the giveaway ${giveaway.giveawayId} could not be deleted: ${error.message}`));
};
