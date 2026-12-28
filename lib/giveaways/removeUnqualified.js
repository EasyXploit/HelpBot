// Function to remove from a running giveaway the participants who no longer meet its requirements (or are no longer in the server), which is used when its requirements are changed
// Returns how many participants were removed
export default async (giveaway) => {

    // Creates an array to store the participants to remove
    const removedIds = [];

    // For each participant
    for (const participantId of giveaway.participants) {

        // Looks for the member
        const member = await client.functions.utils.fetch('member', participantId);

        // Marks it to be removed, if it is no longer in the server or it no longer meets the requirements
        if (!member || (await client.functions.giveaways.checkRequirements(member, giveaway.requirements)).length > 0) removedIds.push(participantId);
    };

    // Removes them, if there is any (without overwriting the members who take part in the meantime)
    if (removedIds.length > 0) await client.functions.db.setData('giveaway', giveaway.giveawayId, { $pull: { participants: { $in: removedIds } } });

    // Returns how many participants were removed
    return removedIds.length;
};
