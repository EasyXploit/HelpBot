// Function to delete the suggestions in voting of a member who has left the server (or has been kicked), if it is configured
export default async (userId) => {

    // Aborts if the module is disabled, or if the suggestions of the members who leave are not deleted
    if (!await client.functions.db.getConfig('system.modules.suggestions') || !await client.functions.db.getConfig('suggestions.removeOnLeave')) return;

    // Stores the suggestions in voting of the member
    const suggestions = await client.functions.db.getData('suggestion', null, { authorId: userId, status: 'pending' }) || [];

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
