// Imports the necessary libraries
import crypto from 'crypto';    // Random numbers, so the draws can not be predicted

// Function to draw the winners of a giveaway among its participants who still meet its requirements (and are still in the server), which returns their IDs
// The members to exclude (like the current winners, when one of them is replaced) are not drawn
export default async (giveaway, count, excludedIds = []) => {

    // Stores the participants who can win, in a random order
    const candidates = giveaway.participants.filter(participantId => !excludedIds.includes(participantId));

    // Shuffles them
    for (let index = candidates.length - 1; index > 0; index--) {

        // Stores a random position from the start up to the current one
        const randomIndex = crypto.randomInt(index + 1);

        // Swaps both positions
        [candidates[index], candidates[randomIndex]] = [candidates[randomIndex], candidates[index]];
    };

    // Creates an array to store the winners
    const winners = [];

    // For each candidate, until there are enough winners
    for (const candidateId of candidates) {

        // Stops if there are enough winners
        if (winners.length >= count) break;

        // Looks for the member
        const member = await client.functions.utils.fetch('member', candidateId);

        // Omits it if it is no longer in the server
        if (!member) continue;

        // Omits it if it no longer meets the requirements
        if ((await client.functions.giveaways.checkRequirements(member, giveaway.requirements)).length > 0) continue;

        // Adds it to the winners
        winners.push(candidateId);
    };

    // Returns the winners
    return winners;
};
