// Function to publish the next repetition of a recurring giveaway, which schedules the following one (skipping the ones missed while the bot was offline) and ends the recurring giveaway when it reaches its limit
// If it has to, the messages of the previous repetition are deleted (when it has ended and none of its winners can still claim the prize, or later otherwise)
// Returns the result of the publication, or nothing if it could not be published
export default async (recurring, { moderator = client.user } = {}) => {

    // Stores the settings of its repetitions
    const template = recurring.template;

    // Generates the giveaway of the repetition
    const giveaway = await client.functions.db.genData('giveaway', {
        giveawayId: await client.functions.utils.generateSid(),
        status: 'scheduled',
        prize: template.prize,
        description: template.description || undefined,
        winnersCount: template.winnersCount,
        hostId: recurring.hostId,
        channelId: template.channelId,
        requirements: template.requirements,
        announceMode: template.announceMode,
        createEvent: template.createEvent,
        claimTime: template.claimTime,
        delivery: template.delivery ? { channelId: template.delivery.channelId || '', mentions: [...(template.delivery.mentions || [])], dmUserIds: [...(template.delivery.dmUserIds || [])] } : {},
        recurringId: recurring.recurringId,
        participants: [],
        winners: [],
        createdTimestamp: Date.now(),
        duration: template.duration,
        startTimestamp: Date.now(),
        endTimestamp: Date.now() + template.duration
    });

    // Stores the previous repetition, if any
    const previousId = recurring.lastGiveawayId;

    // Counts the repetition
    recurring.repetitionsDone++;

    // Stores it as the last one
    recurring.lastGiveawayId = giveaway.giveawayId;

    // Schedules the next one
    recurring.nextTimestamp = await client.functions.utils.dateTime.addInterval(recurring.nextTimestamp, recurring.frequency.unit, recurring.frequency.every);

    // Skips the ones that should have been published while the bot was offline
    while (recurring.nextTimestamp <= Date.now()) recurring.nextTimestamp = await client.functions.utils.dateTime.addInterval(recurring.nextTimestamp, recurring.frequency.unit, recurring.frequency.every);

    // Ends the recurring giveaway, if it has reached its limit of repetitions or the next one would be after its end
    if ((recurring.repetitionsLimit > 0 && recurring.repetitionsDone >= recurring.repetitionsLimit) || (recurring.untilTimestamp > 0 && recurring.nextTimestamp > recurring.untilTimestamp)) recurring.status = 'ended';

    // Saves the recurring giveaway before publishing, so the repetition is not published twice if something fails
    await recurring.save();

    // Publishes the repetition
    const result = await client.functions.giveaways.publishGiveaway(giveaway, { moderator: moderator });

    // If the messages of the previous repetition have to be deleted
    if (recurring.deletePrevious && previousId) {

        // Looks for the previous repetition
        const previous = await client.functions.db.getData('giveaway', previousId);

        // If it still exists
        if (previous) {

            // Marks that its messages have to be deleted
            previous.deleteWhenClaimed = true;

            // Saves it
            await previous.save();

            // Deletes them now, if they can already be deleted
            await client.functions.giveaways.deleteMessages(previous);
        };
    };

    // Returns the result of the publication
    return result;
};
