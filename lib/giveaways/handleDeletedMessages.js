// Function to cancel the running giveaways whose messages have been deleted, as nobody can take part in them anymore, which receives the IDs of the deleted messages
export default async (messageIds) => {

    // Looks for the running giveaways of those messages
    const giveaways = await client.functions.db.getData('giveaway', null, { messageId: { $in: messageIds }, status: 'running' }) || [];

    // For each of them
    for (const giveaway of giveaways) {

        // Forgets its message, as it no longer exists
        giveaway.messageId = null;

        // Cancels it
        await client.functions.giveaways.cancelGiveaway(giveaway);
    };
};
