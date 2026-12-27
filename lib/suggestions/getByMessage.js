// Function to look for the suggestion of a message of the suggestions channel, which returns it, or nothing if the message is not the one of a suggestion (or it was removed)
export default async (messageId) => {

    // Looks for the suggestion of the message
    const suggestion = (await client.functions.db.getData('suggestion', null, { 'message.messageId': messageId }) || [])[0];

    // Returns it, unless it was removed
    return suggestion && suggestion.status !== 'removed' ? suggestion : null;
};
