// Function to remove a member from the running giveaways in which it no longer meets the requirements, which is used when it is timed out or warned
export default async (member) => {

    // Stores the running giveaways in which the member takes part
    const giveaways = await client.functions.db.getData('giveaway', null, { status: 'running', participants: member.id }) || [];

    // For each of them
    for (const giveaway of giveaways) {

        // Skips it if the member still meets its requirements
        if ((await client.functions.giveaways.checkRequirements(member, giveaway.requirements)).length === 0) continue;

        // Removes the member from the participants
        await client.functions.db.setData('giveaway', giveaway.giveawayId, { $pull: { participants: member.id } });

        // Updates its message
        await client.functions.giveaways.updateMessage(giveaway.giveawayId);
    };
};
