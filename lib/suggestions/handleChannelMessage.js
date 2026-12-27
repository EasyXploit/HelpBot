// Stores how long the warnings shown in the suggestions channel are kept, in milliseconds
const WARNING_DURATION = 10000;

// Function to turn the messages sent in the suggestions channel into suggestions, which returns whether the message was sent in that channel (so it is not handled as a normal message)
// It receives whether the message passed the automatic moderation filters, as the filters already acted on it if it did not
export default async (message, isPermitted) => {

    // Returns that it was not handled if the module is disabled
    if (!await client.functions.db.getConfig('system.modules.suggestions')) return false;

    // Stores the settings of the suggestions
    const suggestionsConfig = await client.functions.db.getConfig('suggestions');

    // Returns that it was not handled if it was not sent in the suggestions channel, or if writing there does not create suggestions
    if (!suggestionsConfig.createFromChannel || !suggestionsConfig.channelId || message.channel.id !== suggestionsConfig.channelId) return false;

    // Returns that it was handled if it was filtered, as the filter already acted on it
    if (!isPermitted) return true;

    // Stores the translations
    const locale = client.locale.lib.suggestions.createSuggestion;

    // Stores the text of the suggestion
    const content = message.content.trim();

    // Stores why the suggestion can not be made, if it can not
    const blockedReason = content.length === 0 ? locale.onlyText : await client.functions.suggestions.checkLimits(message.member, content);

    // If it can not be made
    if (blockedReason) {

        // Deletes the message
        await message.delete().catch(() => null);

        // Warns the member in the channel
        const warning = await message.channel.send({ content: `<@${message.author.id}>`, embeds: [ await client.functions.utils.statusEmbed('error', `${blockedReason}.`, locale.statusTitles.failed) ] }).catch(() => null);

        // Deletes the warning after a moment
        if (warning) setTimeout(() => warning.delete().catch(() => null), WARNING_DURATION);

        // Returns that it was handled
        return true;
    };

    // Publishes the suggestion
    await client.functions.suggestions.createSuggestion(message.member, content);

    // Deletes the original message
    await message.delete().catch(() => null);

    // Returns that it was handled
    return true;
};
