// Stores the statuses in which a suggestion is resolved
const RESOLVED_STATUSES = ['approved', 'rejected', 'implemented'];

// Function to put the message of a suggestion where it has to be according to its status, which edits it if it is already there, or publishes it again and deletes the previous one otherwise
// The resolved suggestions can be kept in the channel or deleted from it, and the rest are always in the suggestions channel (so a deleted suggestion that is reopened is published again)
export default async (suggestion) => {

    // Stores the settings of the suggestions
    const suggestionsConfig = await client.functions.db.getConfig('suggestions');

    // Stores whether the suggestion is resolved
    const isResolved = RESOLVED_STATUSES.includes(suggestion.status);

    // Stores the channel where its message has to be (none, if it has to be deleted)
    const targetChannelId = isResolved && suggestionsConfig.resolvedAction === 'delete' ? null : suggestionsConfig.channelId;

    // Looks for the channel of its current message, if it has one
    const currentChannel = suggestion.message && suggestion.message.messageId ? await client.functions.utils.fetch('channel', suggestion.message.channelId) : null;

    // Looks for its current message
    const currentMessage = currentChannel ? await client.functions.utils.fetch('message', suggestion.message.messageId, currentChannel) : null;

    // If the suggestion is resolved and its message has a thread, closes it, as it is no longer discussed
    if (currentMessage && isResolved && currentMessage.thread) await currentMessage.thread.edit({ locked: true, archived: true }).catch(error => logger.warn(`The thread of the suggestion ${suggestion.suggestionId} could not be closed: ${error.message}`));

    // If the suggestion is reopened and its message has a closed thread, opens it again
    if (currentMessage && suggestion.status === 'pending' && currentMessage.thread && currentMessage.thread.locked) await currentMessage.thread.edit({ locked: false, archived: false }).catch(error => logger.warn(`The thread of the suggestion ${suggestion.suggestionId} could not be opened again: ${error.message}`));

    // If the message is already in its channel, edits it and aborts
    if (currentMessage && currentMessage.channelId === targetChannelId) return await currentMessage.edit(await client.functions.suggestions.renderSuggestion(suggestion));

    // Looks for the channel where it has to be published, if it has to be
    const targetChannel = targetChannelId ? await client.functions.utils.fetch('channel', targetChannelId) : null;

    // Publishes the message in that channel (without the property to replace the attachments, as it is a new message)
    const newMessage = targetChannel ? await targetChannel.send({ ...await client.functions.suggestions.renderSuggestion(suggestion), attachments: undefined }) : null;

    // Stores the new message of the suggestion (or none), before deleting the previous one, so its deletion does not delete the suggestion
    suggestion.message = newMessage ? { channelId: newMessage.channelId, messageId: newMessage.id } : { channelId: null, messageId: null };

    // Saves it
    await client.functions.db.setData('suggestion', suggestion.suggestionId, { message: suggestion.message });

    // Deletes the previous message, if there was one
    if (currentMessage) await currentMessage.delete().catch(error => logger.warn(`The previous message of the suggestion ${suggestion.suggestionId} could not be deleted: ${error.message}`));
};
