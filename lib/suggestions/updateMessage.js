// Stores the time to wait before updating the message of a suggestion after a vote, in milliseconds, so the votes made at the same time are shown with a single edit
const VOTES_DELAY = 3000;

// Stores the pending updates of the messages, by the ID of their suggestions
const pendingUpdates = new Map();

// Function to edit the message of a suggestion
async function editMessage(suggestionId) {

    // Looks for the suggestion again, so the message shows its latest votes and status
    const suggestion = await client.functions.db.getData('suggestion', suggestionId);

    // Aborts if it no longer exists, was removed or has no message
    if (!suggestion || suggestion.status === 'removed' || !suggestion.message || !suggestion.message.messageId) return;

    // Looks for the channel of the message
    const channel = await client.functions.utils.fetch('channel', suggestion.message.channelId);

    // Looks for the message
    const message = channel ? await client.functions.utils.fetch('message', suggestion.message.messageId, channel) : null;

    // Aborts if it no longer exists
    if (!message) return;

    // Edits the message
    await message.edit(await client.functions.suggestions.renderSuggestion(suggestion));
};

// Function to update the message of a suggestion, which is done after a short time when it is because of a vote (so several votes are shown with a single edit), or at once otherwise
export default async (suggestionId, { immediate = false } = {}) => {

    // If it has to be done at once
    if (immediate) {

        // Cancels the pending update, if there is one
        clearTimeout(pendingUpdates.get(suggestionId));

        // Deletes it from the pending ones
        pendingUpdates.delete(suggestionId);

        // Edits the message
        return await editMessage(suggestionId);
    };

    // Aborts if there is already a pending update, as it will show this change too
    if (pendingUpdates.has(suggestionId)) return;

    // Schedules the update
    pendingUpdates.set(suggestionId, setTimeout(async () => {

        // Deletes it from the pending ones
        pendingUpdates.delete(suggestionId);

        try {

            // Edits the message
            await editMessage(suggestionId);

        } catch (error) {

            // Logs the error
            logger.error(error.stack);
        };
    }, VOTES_DELAY));
};
