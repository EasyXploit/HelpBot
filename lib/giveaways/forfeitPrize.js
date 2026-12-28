// Function to take the prize from a winner who has not claimed it yet, because the time to claim it is over ("expired") or because it left the server ("left")
// The winner can not be drawn again in the giveaway, and another one is drawn in its place
export default async (giveaway, winnerId, reason) => {

    // Marks that the winner can not be drawn again
    if (!giveaway.forfeited.includes(winnerId)) giveaway.forfeited.push(winnerId);

    // Draws another winner in its place, which also saves the giveaway
    await client.functions.giveaways.finishGiveaway(giveaway, { replaceId: winnerId, forfeitReason: reason });
};
