// Function to check the text of a suggestion written in a form with the automatic moderation filters, as if it was a message sent in a channel, which returns whether it is allowed
// It is checked as if it was written in the given channel (the suggestions channel, so its exceptions of the filters apply), and if it breaks a filter, the filter acts as it would with a message there
export default async (member, content, channel) => {

    // Returns that it is allowed if the automatic moderation is disabled
    if (!await client.functions.db.getConfig('system.modules.moderation') || !await client.functions.db.getConfig('moderation.automodEnabled')) return true;

    // Generates a message with the text, which can not be deleted as it was not sent
    const message = {
        id: `${Date.now()}`,
        content: content,
        author: member.user,
        member: member,
        channel: channel,
        attachments: new discord.Collection(),
        deletable: true,
        delete: async () => {}
    };

    // Returns whether the message passes the filters
    return await client.functions.moderation.checkMessage(message);
};
