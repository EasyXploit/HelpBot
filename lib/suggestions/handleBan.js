// Function to clean the suggestions of a user who has been banned, deleting the ones that it made (as configured) and removing its votes, so a spammer or a wave of accounts does not leave suggestions or votes behind
export default async (userId) => {

    // Stores which suggestions of the user have to be deleted
    const removeOnBan = await client.functions.db.getConfig('suggestions.removeOnBan');

    // If any has to be deleted
    if (removeOnBan && removeOnBan !== 'none') {

        // Stores the suggestions of the user that are still in the channel (only the pending ones, unless all of them have to be deleted)
        const suggestions = await client.functions.db.getData('suggestion', null, removeOnBan === 'all' ? { authorId: userId, status: { $ne: 'removed' } } : { authorId: userId, status: 'pending' }) || [];

        // For each of them
        for (const suggestion of suggestions) {

            // Deletes it from the database first, so the deletion of its message does not look for it
            await client.functions.db.delData('suggestion', suggestion.suggestionId);

            // Looks for the channel of its message
            const channel = suggestion.message && suggestion.message.channelId ? await client.functions.utils.fetch('channel', suggestion.message.channelId) : null;

            // Looks for its message
            const message = channel ? await client.functions.utils.fetch('message', suggestion.message.messageId, channel) : null;

            // Deletes the message, if it still exists
            if (message) await message.delete().catch(error => logger.warn(`The message of the suggestion ${suggestion.suggestionId} could not be deleted: ${error.message}`));
        };
    };

    // Stores the pending suggestions that the user voted
    const votedSuggestions = await client.functions.db.getData('suggestion', null, { status: 'pending', $or: [{ 'votes.up': userId }, { 'votes.down': userId }] }) || [];

    // For each of them
    for (const suggestion of votedSuggestions) {

        // Removes the votes of the user
        await client.functions.db.setData('suggestion', suggestion.suggestionId, { $pull: { 'votes.up': userId, 'votes.down': userId } });

        // Updates its message
        await client.functions.suggestions.updateMessage(suggestion.suggestionId);
    };
};
