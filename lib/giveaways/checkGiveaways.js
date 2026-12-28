// Stores whether a check is in progress, so the checks do not overlap
let checking = false;

// Function to end the running giveaways whose time is over (also the ones that ended while the bot was offline), drawing their winners
export default async () => {

    // Aborts if a check is in progress
    if (checking) return;

    // Marks that a check is in progress
    checking = true;

    try {

        // Aborts if the module is disabled
        if (!await client.functions.db.getConfig('system.modules.giveaways')) return;

        // Stores the running giveaways whose time is over
        const giveaways = await client.functions.db.getData('giveaway', null, { status: 'running', endTimestamp: { $lte: Date.now() } }) || [];

        // Ends each of them
        for (const giveaway of giveaways) await client.functions.giveaways.finishGiveaway(giveaway).catch(error => logger.error(`The giveaway ${giveaway.giveawayId} could not be ended: ${error.stack}`));

    } catch (error) {

        // Logs the error
        logger.error(error.stack);

    } finally {

        // Marks that the check has ended
        checking = false;
    };
};
