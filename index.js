// Imports the ability to require CommonJS modules
import { createRequire } from 'module';

// Makes it available globally
global.require = createRequire(import.meta.url);

// Stores the global availability status of the bot
global.readyStatus = false;

// Loads the environment variables from the .env file (if it exists), without showing a message
require('dotenv').config({ quiet: true });

// Imports the ability to access the file system
import * as fs from 'fs';

// Makes it available globally
global.fs = fs;

// If the "NODE_ENV" environment variable is not established, it establishes it in development mode
if (!process.env.NODE_ENV) process.env.NODE_ENV = 'development';

// Imports the loaders
import { loadLogger, loadLocales, splashLogo, loadErrorTracker, loadDatabase, loadFunctions, loadEvents, loadTemporaryResponses, login } from 'helpbot/loaders';

// Imports the function to shut down the bot gracefully
import shutdown from './lib/utils/shutdown.js';

// Imports the functions to manage the errors that do not depend on the bot
import manageExternalError, { getExternalReason } from './lib/managers/externalError.js';

// Imports the function to obtain the path of the local configuration file
import configFile from './lib/utils/configFile.js';

// Loads the logs handler
await loadLogger();

// Stores the local configuration from the configuration file
const localConfig = require(configFile());

// Loads the remote error handler, if enabled in the local configuration or if a Sentry DSN is provided through the environment variables
if (localConfig.errorTracking.enabled || (process.env.SENTRY_DSN && process.env.SENTRY_DSN.length > 0) || process.env.NODE_ENV !== 'production') loadErrorTracker(localConfig);

// Loads the target language from the environment variables, or from the local configuration
let targetLocale = process.env.LOCALE && process.env.LOCALE.length > 0 ? process.env.LOCALE : localConfig.locale;

// If the translation file for this language does not exist
if (!fs.existsSync(`./locales/${targetLocale}.json`)) {

    // Sends a notice to the console
    logger.warn(`There is no locale file for the selected language (${targetLocale}), so "en-US" will be used instead`);

    // Replaces the target language with the default one
    targetLocale = 'en-US';

    // If the language came by configuration
    if (!process.env.LOCALE || process.env.LOCALE.length === 0) {

        // Replaces it with the default one
        localConfig.locale = targetLocale;

        // Updates the configuration file with the changes
        fs.writeFile(configFile(), JSON.stringify(localConfig, null, 4), async err => { if (err) throw err; });

        // Sends a notice to the console
        logger.warn('The language has been replaced by the default one (en-US) in the local configuration file');
    };
};

// Stores the translations to the configured language, completed with the ones of the default language that it is missing
const locale = await loadLocales(targetLocale);

// Rejected and not managed promises management
process.on('unhandledRejection', error => {

    // Logs when the bot is unable to connect to the repository due to an API restriction (missing token, missing releases or unknown repository)
    if (error.toString().includes('This repository requires a token or does not exist')) return logger.warn('The bot was unable to connect to the repository due to an API restriction (missing token, missing releases or unknown repository)');

    // Logs when a message cannot be sent to a user due to an API restriction
    if (error.toString().includes('Cannot send messages to this user') || error.toString().includes('Unknown Message')) return logger.warn('The bot was unable to deliver a message to a user due to an API restriction');

    // Omits certain errors that are not expected to be handled
    if (error.toString().includes('Prompt was canceled')) return;

    // Stores the reason, if the error does not depend on the bot (like the timeouts of the Discord API)
    const reason = getExternalReason(error);

    // Manages it as a warning
    if (reason) return manageExternalError(error, reason, 'A promise was rejected by an error that does not depend on the bot');

    // Sends an error message to the console
    logger.error(`Unhandled rejected promise: ${error?.stack ?? error}`);

    // Sends the exception to the remote error handler
    require('@sentry/node').captureException(error);
});

// Shuts down the bot gracefully when the process is stopped (when stopping or updating the container, or with Ctrl+C)
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, async () => {

    // Logs the shutdown
    logger.info(`A stop signal (${signal}) was received, so the bot will be shut down`);

    // Shuts down the bot gracefully
    await shutdown();
});

// Shows the starting logo on the console
await splashLogo(locale.lib.loaders.splashLogo);

// Indicates that the bot is starting
logger.info(`${locale.index.startupMsg} ...`);

// Executes the database loader
await loadDatabase(localConfig);

// Globally loads the wrapper to interact with the Discord's API
global.discord = require('discord.js');

// Indicates the start of the client load on the console
logger.debug('Starting the client');

// Loads a new discord client instance
global.client = new discord.Client({
    intents: [
        discord.GatewayIntentBits.Guilds,
        discord.GatewayIntentBits.GuildMessages,
        discord.GatewayIntentBits.MessageContent,
        discord.GatewayIntentBits.GuildMessageReactions,
        discord.GatewayIntentBits.GuildMembers,
        discord.GatewayIntentBits.GuildBans,
        discord.GatewayIntentBits.DirectMessages,
        discord.GatewayIntentBits.GuildVoiceStates,
        discord.GatewayIntentBits.GuildPresences
    ],
    partials: [
        discord.Partials.Message,
        discord.Partials.Channel,
        discord.Partials.Reaction
    ],
    enforceNonce: true
});

// Indicates the completion of client loading in the console
logger.debug('Client started successfully');

// Stores the remote error handling library in the client
client.errorTracker = require('@sentry/node');

// Stores the library to generate MD5 hashes in the client
client.md5 = require('md5');

// Stores the local configuration in the client
client.localConfig = localConfig;

// Stores the preferred language in the client
client.locale = locale;

// Loads the global functions in the client
await loadFunctions();

// Loads the event managers
await loadEvents();

// Makes temporary the private confirmations of the interactions
loadTemporaryResponses();

// Loads the login handler
await login();
