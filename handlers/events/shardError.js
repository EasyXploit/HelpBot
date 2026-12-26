// Imports the function to identify the errors that do not depend on the bot
import { getExternalReason } from '../../lib/managers/externalError.js';

// Exports the event management function
export default async (error, shardId, locale) => {

    // Stores the reason if the error does not depend on the bot (like an outage of the Discord WebSocket)
    const reason = getExternalReason(error);

    // Manages it as a warning, from which discord.js recovers by reconnecting
    if (reason) return client.functions.managers.externalError(error, reason, 'A connection to the Discord WebSocket found an error that does not depend on the bot, so it will reconnect automatically', { shardId: shardId });

    // Manages the rest of errors as errors of the bot
    await client.functions.managers.eventError(error, 'shardError');
};
