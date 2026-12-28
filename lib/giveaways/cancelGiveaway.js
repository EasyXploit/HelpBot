// Function to cancel a running or scheduled giveaway, without drawing its winners, which updates its message and records it (with an optional warning)
export default async (giveaway, { moderator = client.user, warning = null } = {}) => {

    // Marks it as cancelled
    giveaway.status = 'cancelled';

    // Stores when it ended
    giveaway.endedTimestamp = Date.now();

    // Saves the giveaway
    await giveaway.save();

    // Updates its message at once
    await client.functions.giveaways.updateMessage(giveaway.giveawayId, { immediate: true });

    // Ends its event of the server, if it has one
    await client.functions.giveaways.closeEvent(giveaway);

    // Records it
    await client.functions.giveaways.logEvent(giveaway, 'cancelled', { moderator: moderator, warning: warning });
};
