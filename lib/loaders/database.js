// Imports the necessary libraries
import migrate from '../db/migrate.js';                                       // Function to migrate the documents of the database
import importV8, { findV8Directory } from '../../migrations/v8/import.js';    // Functions to import the configuration and the data of version 8, and to find their files
import docsURL from '../utils/docsURL.js';                                    // Function to obtain the URL of the documentation

// Exports a function to connect to the database
export async function loadDatabase(localConfig) {

    // Requires the module to communicate with the database
    const mongoose = require('mongoose');

    // Stores the dependency to record errors remotely
    const errorTracker = require('@sentry/node');

    // Method to handle inadequate environment variables
    const handleInvalidEnv = (variable) => {

        // Stores the possible error messages
        const variableErrors = {
            target: 'No database target direction has been provided',
            port: 'No database port has been provided, or it is not a number',
            name: 'No database name has been provided',
            authSource: 'No database provided for authorization',
            username: 'A username has not been provided for the database connection',
            password: 'A password has not been provided for the connection to the database'
        };

        // Notifies the error through the console depending on the type
        logger.error(`${variableErrors[variable]}. The program will stop`);

        // Aborts the process in a clean way
        process.exit(1);
    };

    // Stores the target of the connection
    const target = process.env.DB_TARGET && process.env.DB_TARGET.length > 0 ? process.env.DB_TARGET : localConfig.database.target;

    // Stores the port
    const port = process.env.DB_PORT && process.env.DB_PORT.length > 0 ? process.env.DB_PORT : localConfig.database.port;

    // Stores the name of the database
    const name = process.env.DB_NAME && process.env.DB_NAME.length > 0 ? process.env.DB_NAME : localConfig.database.name;

    // Stores the database to authenticate against
    const authSource = process.env.DB_AUTH_SOURCE && process.env.DB_AUTH_SOURCE.length > 0 ? process.env.DB_AUTH_SOURCE : localConfig.database.authSource;

    // Stores the username
    const username = process.env.DB_USERNAME && process.env.DB_USERNAME.length > 0 ? process.env.DB_USERNAME : localConfig.database.username;

    // Stores the password
    const password = process.env.DB_PASSWORD && process.env.DB_PASSWORD.length > 0 ? process.env.DB_PASSWORD : localConfig.database.password;

    // If no database was configured, but the files of version 8 are found (for example, when this version runs with the Docker Compose file of version 8)
    if (!target && findV8Directory()) {

        // Explains how to update from version 8 through the console
        logger.error(`This is version 9 of the bot, which stores its data in MongoDB, but it is running with the files of version 8 and without a database (for example, with the Docker Compose file of version 8). Nothing was changed, so the files of version 8 are intact. To update, follow the steps of ${docsURL('getting-started.md#updating-from-version-8')}, or use the "8" tag of the image to keep using version 8. The program will stop`);

        // Aborts the process in a clean way
        process.exit(1);
    };

    // Checks that the target has been provided
    if (!target) return handleInvalidEnv('target');

    // Checks that a valid port has been provided
    if (!port || isNaN(port)) return handleInvalidEnv('port');

    // Checks that the name has been provided
    if (!name) return handleInvalidEnv('name');

    // Checks that the database to authenticate against has been provided
    if (!authSource) return handleInvalidEnv('authSource');

    // Checks that the username has been provided
    if (!username) return handleInvalidEnv('username');

    // Checks that the password has been provided
    if (!password) return handleInvalidEnv('password');

    // Indicates the initial state of the load on the console
    logger.debug(`Starting connection to database: ${authSource}`);

    // Generates an object with the necessary options for the connection
    const options = {
        authSource: authSource,     // The database containing user credentials
        user: username,             // The database username
        pass: password,             // The database user password
        autoIndex: false,           // Mongoose will not create indexes automatically for any model associated with this connection
        connectTimeoutMS: 10000,    // How long will the MongoDB controller wait before eliminating a socket due to inactivity
        family: 4                   // To connect using IPV4
    };

    // Generates the URI for the connection with the database
    const connectionString = `mongodb://${target}:${port}/${name}`;

    // Connects to the database with the options provided, waiting for it
    await mongoose.connect(connectionString, options)
        .catch(error => {

            // Captures the exception and sends it to the remote error handler
            errorTracker.captureException(error);

            // Shows an error through the console
            logger.error(`Could not connect to the database, so the program will stop: ${error.stack}`);

            // Aborts the process in a clean way
            process.exit(1);
        });

    // Notifies the connection on the console
    logger.debug('Connection to the database successfully opened');

    // If the bot runs in production (in development, the migrations are run by hand)
    if (process.env.NODE_ENV === 'production') {

        // Notifies the check of the documents through the console
        logger.debug('Checking that all DB documents have the correct version');

        // Migrates the documents of the database to this version, before the bot uses them
        await migrate(mongoose.connection.db, mongoose.connection.getClient());

        // Imports the configuration and the data of version 8, if the database is empty and its files are found
        await importV8(mongoose.connection.db, localConfig);
    };

    // When the bot suffers a connection error with the database
    mongoose.connection.on('error', error => {

        // Captures the exception and sends it to the remote error handler
        errorTracker.captureException(error);

        // Shows an error through the console
        logger.error(`Connection to the database error: ${error.stack}`);
    });

    // Alerts when the bot is disconnected from the database
    mongoose.connection.on('disconnected', () => logger.warn('Connection to the database aborted. Reconnection will be attempted'));

    // Alerts when the reconnection attempt to the database fails
    mongoose.connection.on('reconnected', () => logger.debug('Connection to the database restablished'));
};
