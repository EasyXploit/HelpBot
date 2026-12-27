// Function to change the status of a suggestion, which records it in its history, puts its message where it has to be and notifies its author if the change has to be notified
export default async (suggestion, newStatus, { moderator, reason = null } = {}) => {

    // Changes the status
    suggestion.status = newStatus;

    // Stores the reason, which is shown on the suggestion
    suggestion.reason = reason;

    // Stores when it was resolved, or deletes it if it is reopened
    suggestion.resolvedTimestamp = newStatus === 'pending' ? null : Date.now();

    // Records the change
    suggestion.history.push({ action: newStatus === 'pending' ? 'reopened' : newStatus, memberId: moderator.id, reason: reason, timestamp: Date.now() });

    // Saves the suggestion
    await suggestion.save();

    // Puts its message where it has to be, with its new status
    await client.functions.suggestions.syncMessage(suggestion);

    // Notifies the author, if it was resolved
    if (['approved', 'rejected', 'implemented'].includes(newStatus)) await client.functions.suggestions.notifyAuthor(suggestion, newStatus, { moderator: moderator, reason: reason });
};
