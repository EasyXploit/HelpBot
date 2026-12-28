// Exports the event management function
export default async (message) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (message.guildId !== client.baseGuild.id) return;

        // Marks the message as deleted in its reports, if it was reported
        await client.functions.reports.markDeletedMessages([message.id]);

        // Deletes its suggestion, if it was the message of a suggestion
        await client.functions.suggestions.handleDeletedMessages([message.id]);

        // Cancels its giveaway, if it was the message of a running giveaway
        await client.functions.giveaways.handleDeletedMessages([message.id]);

    } catch (error) {

        // Invokes the error handler
        await client.functions.managers.eventError(error, 'messageDelete');
    };
};
