// Function to remove from all the running giveaways the participants who no longer meet their requirements, which is used when the blacklist is changed
export default async () => {

    // Stores the running giveaways
    const giveaways = await client.functions.db.getData('giveaway', null, { status: 'running' }) || [];

    // For each of them
    for (const giveaway of giveaways) {

        // Removes the participants who no longer meet the requirements, and updates its message if any was removed
        if (await client.functions.giveaways.removeUnqualified(giveaway) > 0) await client.functions.giveaways.updateMessage(giveaway.giveawayId);
    };
};
