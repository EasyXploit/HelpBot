// Exports the event management function
export default async (messages, channel) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (channel.guildId !== client.baseGuild.id) return;

        // Marks the messages as deleted in their reports, if they were reported
        await client.functions.reports.markDeletedMessages(Array.from(messages.keys()));

        // Deletes their suggestions, if they were messages of suggestions
        await client.functions.suggestions.handleDeletedMessages(Array.from(messages.keys()));

        // Cancels their giveaways, if they were messages of running giveaways
        await client.functions.giveaways.handleDeletedMessages(Array.from(messages.keys()));

    } catch (error) {

        // Invokes the error handler
        await client.functions.managers.eventError(error, 'messageDeleteBulk');
    };
};
