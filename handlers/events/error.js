// Imports the function to identify the errors that do not depend on the bot
import { getExternalReason } from '../../lib/managers/externalError.js';

// Exports the event management function
export default async (error, locale) => {

    // Stores the reason if the error does not depend on the bot (like a closed connection to Discord)
    const reason = getExternalReason(error);

    // Manages it as a warning, if so
    if (reason) return client.functions.managers.externalError(error, reason, 'The client found an error that does not depend on the bot');

    // Manages the rest of errors as errors of the bot
    await client.functions.managers.eventError(error, 'error');
};
