// Function to remove a banned user from the running giveaways, so it can not win them
export default async (userId) => {

    // Stores the running giveaways in which the user takes part
    const giveaways = await client.functions.db.getData('giveaway', null, { status: 'running', participants: userId }) || [];

    // For each of them
    for (const giveaway of giveaways) {

        // Removes the user from the participants
        await client.functions.db.setData('giveaway', giveaway.giveawayId, { $pull: { participants: userId } });

        // Updates its message
        await client.functions.giveaways.updateMessage(giveaway.giveawayId);
    };
};
