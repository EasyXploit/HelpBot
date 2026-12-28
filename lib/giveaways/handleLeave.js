// Function to remove a member who left the server from the giveaways, as it loses every right in them
// It is removed from the participants of the running giveaways, and it loses the prizes that it has not claimed yet, which are drawn again
export default async (userId) => {

    // Stores the running giveaways in which the member takes part
    const runningGiveaways = await client.functions.db.getData('giveaway', null, { status: 'running', participants: userId }) || [];

    // For each of them
    for (const giveaway of runningGiveaways) {

        // Removes the member from the participants
        await client.functions.db.setData('giveaway', giveaway.giveawayId, { $pull: { participants: userId } });

        // Updates its message
        await client.functions.giveaways.updateMessage(giveaway.giveawayId);
    };

    // Stores the ended giveaways in which the member has a prize that it has not claimed yet
    const unclaimedGiveaways = await client.functions.db.getData('giveaway', null, { status: 'ended', claims: { $elemMatch: { userId: userId, claimedTimestamp: null } } }) || [];

    // Takes the prize from the member in each of them, drawing another winner in its place
    for (const giveaway of unclaimedGiveaways) await client.functions.giveaways.forfeitPrize(giveaway, userId, 'left');
};
