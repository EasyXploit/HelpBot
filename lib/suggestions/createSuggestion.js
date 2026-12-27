// Function to publish a suggestion of a member in the suggestions channel, which returns the message of the suggestion, or nothing if the channel could not be found
export default async (member, content) => {

    // Looks for the suggestions channel
    const channel = await client.functions.utils.fetch('channel', await client.functions.db.getConfig('suggestions.channelId'));

    // Aborts if it could not be found
    if (!channel) return null;

    // Generates the suggestion
    const suggestion = await client.functions.db.genData('suggestion', {
        suggestionId: await client.functions.utils.generateSid(),
        authorId: member.id,
        content: content,
        votes: { up: [], down: [] },
        createdTimestamp: Date.now()
    });

    // Publishes it in the channel (without the property to replace the attachments, as it is a new message), and deletes it if it can not be published
    const message = await channel.send({ ...await client.functions.suggestions.renderSuggestion(suggestion), attachments: undefined }).catch(async error => {

        // Deletes the suggestion
        await client.functions.db.delData('suggestion', suggestion.suggestionId);

        // Throws the error, so it is handled by the caller
        throw error;
    });

    // Stores its message
    suggestion.message = { channelId: channel.id, messageId: message.id };

    // Saves the suggestion
    await suggestion.save();

    // Opens a thread to discuss it, if it is configured (without stopping if it can not be opened)
    if (await client.functions.db.getConfig('suggestions.threads')) await message.startThread({ name: client.functions.utils.truncate(content.replace(/\s+/g, ' '), 100), autoArchiveDuration: discord.ThreadAutoArchiveDuration.OneWeek }).catch(error => logger.warn(`The thread of the suggestion ${suggestion.suggestionId} could not be opened: ${error.message}`));

    // Returns the message of the suggestion
    return message;
};
