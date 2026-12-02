// Function to manage errors in events, which receives the name of the event in which they occurred
export default async (error, eventName) => {

    // The error in console is shown
    logger.error(error.stack);

    // Sends the exception to the remote error handler, with the name of the event
    client.errorTracker.captureException(error, { tags: { event: eventName || 'unknown' } });
};
