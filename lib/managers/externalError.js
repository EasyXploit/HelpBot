// Codes of the network errors that do not depend on the bot (closed connections, DNS failures, timeouts, etc.)
const networkErrorCodes = ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET'];

// Exports a function to obtain the reason of an error that does not depend on the bot (an outage of Discord or of the network), or null if the error comes from the bot
export function getExternalReason(error) {

    // Returns the code if it is a network error
    if (networkErrorCodes.includes(error?.code)) return error.code;
    const networkErrorCode = networkErrorCodes.find(code => error?.message?.includes(code));
    if (networkErrorCode) return networkErrorCode;

    // Returns the status if Discord answered with an error on its side (5xx), both in the WebSocket and in the API
    const gatewayStatus = error?.message?.match(/Unexpected server response: (5\d\d)/)?.[1];
    if (gatewayStatus) return `HTTP ${gatewayStatus}`;
    if (error?.status >= 500) return `HTTP ${error.status}`;

    // Returns the reason if Discord took too long to answer a request
    if (error?.message?.includes('Response timeout of') || error?.name === 'AbortError') return 'timeout';

    // Returns the reason if the server closed the connection without answering
    if (error?.message?.includes('socket hang up')) return 'socket hang up';

    return null;
};

// Exports a function to manage the errors that do not depend on the bot, which are logged as warnings and sent to Sentry with that level, grouped by their reason
export default (error, reason, description, tags = {}) => {

    // Shows a warning in the console
    logger.warn(`${description} (${reason}): ${error?.stack ?? error}`);

    // Sends the exception to the remote error handler as a warning (it does nothing if the handler is not enabled)
    const errorTracker = require('@sentry/node');
    errorTracker.withScope(scope => {
        scope.setLevel('warning');
        scope.setTags({ origin: 'external', reason: reason, ...tags });

        // Groups all the errors with the same reason in the same issue, instead of grouping them by the line of the bot that logs them
        scope.setFingerprint(['external-error', reason]);

        errorTracker.captureException(error);
    });
};
