// Function to look for the giveaway of a message, which returns it, or nothing if the message is not the one of a giveaway
export default async (messageId) => {

    // Looks for the giveaway of the message, and returns it if it was found
    return (await client.functions.db.getData('giveaway', null, { messageId: messageId }) || [])[0] || null;
};
