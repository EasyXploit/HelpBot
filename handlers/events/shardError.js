// Imports the function to identify the errors that do not depend on the bot
import { getExternalReason } from '../../lib/managers/externalError.js';

// Exports the event management function
export default async (error, shardId, locale) => {

    // Manages as a warning the errors that do not depend on the bot (like an outage of the Discord WebSocket), from which discord.js recovers by reconnecting
    const reason = getExternalReason(error);
    if (reason) return client.functions.managers.externalError(error, reason, 'A connection to the Discord WebSocket found an error that does not depend on the bot, so it will reconnect automatically', { shardId: shardId });

    // Manages the rest of errors as errors of the bot
    await client.functions.managers.eventError(error, 'shardError');
};
