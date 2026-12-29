// Function to cancel the pending deliveries of the winners who are no longer winners of a giveaway (as they were replaced), which updates their notices
export default async (giveaway, userIds) => {

    // Stores the pending deliveries of those winners
    const entries = giveaway.deliveries.filter(delivery => userIds.includes(delivery.userId) && !delivery.deliveredTimestamp && !delivery.cancelled);

    // Aborts if there are none
    if (entries.length === 0) return;

    // Marks them as cancelled
    for (const entry of entries) entry.cancelled = true;

    // Saves the giveaway
    await giveaway.save();

    // Updates their notices
    for (const entry of entries) await client.functions.giveaways.updateDeliveryNotices(giveaway, entry);
};
