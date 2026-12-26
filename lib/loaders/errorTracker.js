// Exports a function to load the error handler
export async function loadErrorTracker(localConfig) {

    try {

        // Stores the Sentry DSN, from .env or from the local configuration
        const sentryDSN = process.env.SENTRY_DSN && process.env.SENTRY_DSN.length > 0 ? process.env.SENTRY_DSN : localConfig.errorTracking.sentryDSN;

        // Stores the traces sample rate, from .env or from the local configuration
        const tracesSampleRate = process.env.SENTRY_TRACES_SAMPLE_RATE && process.env.SENTRY_TRACES_SAMPLE_RATE.length > 0 ? process.env.SENTRY_TRACES_SAMPLE_RATE : localConfig.errorTracking.tracesSampleRate;

        // Aborts if a DSN was not provided
        if (!sentryDSN || sentryDSN.length === 0) return;

        // Announces the load of the remote errors handler
        logger.debug('Loading remote error tracker');

        // Aborts and shows a log if Sentry's DSN does not seem valid
        if (!/^https:\/\/[a-zA-Z0-9]{32}@[a-zA-Z0-9.-]+\.[a-z]{2,6}\/\d+$/.test(sentryDSN)) return logger.warn('A valid Sentry DSN has not been provided, so remote exception tracking will not be enabled');

        // Imports the Sentry library
        const sentry = require('@sentry/node');

        // Imports the configuration of the package, to know the version of the bot
        const packageConfig = require('./package.json');

        // Initializes the connection with Sentry
        sentry.init({
            dsn: sentryDSN, // Provides the DSN (Data Source Name)
            enabled: process.env.NODE_ENV === 'production' ? true : false, // Determines whether samples have to be collected or not
            tracesSampleRate: isNaN(parseFloat(tracesSampleRate)) ? 1.0 : parseFloat(tracesSampleRate),  // Provides the sample collection rate (as a number, since the environment variables are strings)
            release: `helpbot@${packageConfig.version}`, // Provides the version of the bot, so the errors can be grouped by version
            environment: process.env.NODE_ENV || 'development', // Provides the environment in which the bot runs
            serverName: 'helpbot', // Replaces the name of the machine, which is sent by default
            sendDefaultPii: false, // Avoids sending personal data

            // Removes the capture of the rejected promises, as the bot manages them (omitting the expected ones, and sending the errors that do not depend on the bot as warnings)
            integrations: (defaultIntegrations) => defaultIntegrations.filter(integration => integration.name !== 'OnUnhandledRejection')
        });

        // Shows a confirmation message on the console (the samples are only collected in production)
        logger.debug(`Traces sample rate: ${process.env.NODE_ENV === 'production' ? (isNaN(parseFloat(tracesSampleRate)) ? 1.0 : parseFloat(tracesSampleRate)) : 0}. Remote error tracker load completed`);

    } catch (error) {

        // Shows an error message in the console
        logger.error(error.stack);
    };
};
