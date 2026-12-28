// Stores whether a check is in progress, so the checks do not overlap
let checking = false;

// Function to check the giveaways periodically (also the changes that should have happened while the bot was offline)
// It ends the giveaways whose time is over, publishes the scheduled ones and the repetitions of the recurring ones, replaces the winners who did not claim the prize in time and deletes the messages that are pending deletion
export default async () => {

    // Aborts if a check is in progress
    if (checking) return;

    // Marks that a check is in progress
    checking = true;

    try {

        // Aborts if the module is disabled
        if (!await client.functions.db.getConfig('system.modules.giveaways')) return;

        // Stores the running giveaways whose time is over
        const endedGiveaways = await client.functions.db.getData('giveaway', null, { status: 'running', endTimestamp: { $lte: Date.now() } }) || [];

        // Ends each of them
        for (const giveaway of endedGiveaways) await client.functions.giveaways.finishGiveaway(giveaway).catch(error => logger.error(`The giveaway ${giveaway.giveawayId} could not be ended: ${error.stack}`));

        // Stores the ended giveaways with winners whose time to claim the prize is over
        const unclaimedGiveaways = await client.functions.db.getData('giveaway', null, { status: 'ended', claims: { $elemMatch: { claimedTimestamp: null, deadline: { $lte: Date.now() } } } }) || [];

        // For each of them
        for (const giveaway of unclaimedGiveaways) {

            try {

                // Stores the winners who did not claim the prize in time
                const expiredIds = giveaway.claims.filter(claim => !claim.claimedTimestamp && claim.deadline <= Date.now()).map(claim => claim.userId);

                // Takes the prize from each of them, drawing another winner in its place
                for (const winnerId of expiredIds) await client.functions.giveaways.forfeitPrize(giveaway, winnerId, 'expired');

            } catch (error) {

                // Logs the error
                logger.error(`The unclaimed prizes of the giveaway ${giveaway.giveawayId} could not be handled: ${error.stack}`);
            };
        };

        // Stores the scheduled giveaways whose start has arrived
        const scheduledGiveaways = await client.functions.db.getData('giveaway', null, { status: 'scheduled', startTimestamp: { $lte: Date.now() } }) || [];

        // Publishes each of them
        for (const giveaway of scheduledGiveaways) await client.functions.giveaways.publishGiveaway(giveaway).catch(error => logger.error(`The giveaway ${giveaway.giveawayId} could not be published: ${error.stack}`));

        // Stores the recurring giveaways whose next repetition has arrived
        const recurringGiveaways = await client.functions.db.getData('recurringGiveaway', null, { status: 'active', nextTimestamp: { $lte: Date.now() } }) || [];

        // Publishes the next repetition of each of them
        for (const recurring of recurringGiveaways) await client.functions.giveaways.createFromRecurring(recurring).catch(error => logger.error(`The recurring giveaway ${recurring.recurringId} could not be repeated: ${error.stack}`));

        // Stores the giveaways whose messages are pending deletion
        const pendingDeletions = await client.functions.db.getData('giveaway', null, { deleteWhenClaimed: true }) || [];

        // Deletes the messages of each of them, if they can already be deleted
        for (const giveaway of pendingDeletions) await client.functions.giveaways.deleteMessages(giveaway).catch(error => logger.error(`The messages of the giveaway ${giveaway.giveawayId} could not be deleted: ${error.stack}`));

    } catch (error) {

        // Logs the error
        logger.error(error.stack);

    } finally {

        // Marks that the check has ended
        checking = false;
    };
};
