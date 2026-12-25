// Imports the function to identify the errors that do not depend on the bot
import { getExternalReason } from './externalError.js';

// Function to manage errors in events, which receives the name of the event in which they occurred
export default async (error, eventName) => {

    // Manages as a warning the errors that do not depend on the bot (like an outage of Discord), with the name of the event
    const reason = getExternalReason(error);
    if (reason) return client.functions.managers.externalError(error, reason, `The event ${eventName || 'unknown'} found an error that does not depend on the bot`, { event: eventName || 'unknown' });

    // The error in console is shown
    logger.error(error.stack);

    // Sends the exception to the remote error handler, with the name of the event
    client.errorTracker.captureException(error, { tags: { event: eventName || 'unknown' } });
};
