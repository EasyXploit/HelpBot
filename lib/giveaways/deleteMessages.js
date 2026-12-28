// Function to delete the messages of a giveaway (its own and the announcements of its winners), which is used when a new repetition of its recurring giveaway is published
// Returns whether they could be deleted, as they are kept while it is running or any of its winners can still claim the prize
export default async (giveaway) => {

    // Returns that they can not be deleted yet, if it has not ended
    if (['scheduled', 'running'].includes(giveaway.status)) return false;

    // Returns that they can not be deleted yet, if any of its winners can still claim the prize
    if (giveaway.claims.some(claim => !claim.claimedTimestamp && claim.deadline > Date.now())) return false;

    // Looks for the channel of the giveaway
    const channel = giveaway.channelId ? await client.functions.utils.fetch('channel', giveaway.channelId) : null;

    // If the channel still exists
    if (channel) {

        // For each message of the giveaway
        for (const messageId of [giveaway.messageId, ...giveaway.announcementMessageIds].filter(Boolean)) {

            // Looks for the message
            const message = await client.functions.utils.fetch('message', messageId, channel);

            // Deletes it, if it still exists (ignoring the errors, as it can be already gone)
            if (message) await message.delete().catch(error => logger.warn(`A message of the giveaway ${giveaway.giveawayId} could not be deleted: ${error.message}`));
        };
    };

    // Forgets its messages and that they had to be deleted
    await client.functions.db.setData('giveaway', giveaway.giveawayId, { $unset: { messageId: '' }, $set: { announcementMessageIds: [], deleteWhenClaimed: false } });

    // Returns that they were deleted
    return true;
};
