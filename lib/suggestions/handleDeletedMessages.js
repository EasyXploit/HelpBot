// Function to delete from the database the suggestions whose messages have been deleted (by hand, or with a purge), which receives the IDs of the deleted messages
// The suggestions removed by the staff are kept, as they were removed on purpose and their history is kept
export default async (messageIds) => {

    // Looks for the suggestions of those messages
    const suggestions = await client.functions.db.getData('suggestion', null, { 'message.messageId': { $in: messageIds }, status: { $ne: 'removed' } }) || [];

    // Deletes each of them
    for (const suggestion of suggestions) await client.functions.db.delData('suggestion', suggestion.suggestionId);
};
