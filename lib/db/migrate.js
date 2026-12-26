// Imports the necessary libraries
import fs from 'fs';        // File system
import path from 'path';    // Paths of the files

// Imports the functions to make and restore the backups of the database
import { createBackup, restoreBackup, pruneBackups, getBackupsDirectory } from './backups.js';

// Folder of the migrations
const MIGRATIONS_DIRECTORY = path.resolve('migrations');

// Collection where the applied migrations are stored
const CHANGELOG_COLLECTION = 'changelog';

// Function to stop the bot when the database can not be used safely by this version
const stop = message => {

    // Shows the reason in the console
    logger.error(message);

    // Stops the process
    process.exit(1);
};

// Function to migrate the documents of the database to this version of the bot, which makes a backup before it, restores it if the migration fails (or was interrupted), and stops the bot if the database belongs to a newer version
// The folder of the migrations can be changed with "migrationsDirectory" (only for the tests)
export default async (db, client, { migrationsDirectory = MIGRATIONS_DIRECTORY } = {}) => {

    // Stores the version of the bot
    const version = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8')).version;

    // Stores the file where the state of the migration is kept (next to the backups)
    const stateFile = path.join(getBackupsDirectory(), 'migration.json');

    // Stores the state that a previous migration left, if any
    let state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : null;

    // Function to save the state of the migration, or delete it when nothing is pending
    const saveState = newState => {

        // If there is a state to save
        if (newState) {

            // Creates the folder of the file, if it does not exist
            fs.mkdirSync(path.dirname(stateFile), { recursive: true });

            // Writes the state to the file
            fs.writeFileSync(stateFile, JSON.stringify(newState, null, 4));

        // Otherwise, deletes the file if it exists
        } else if (fs.existsSync(stateFile)) fs.rmSync(stateFile);

        // Stores the new state
        state = newState;
    };

    try {

        // If a previous migration was interrupted (the bot stopped while migrating)
        if (state && state.status === 'running') {

            // Warns through the console
            logger.warn(`The previous migration of the database (to version ${state.version}) was interrupted, so the database is being restored from its backup`);

            // Restores the database to how it was before that migration
            await restoreBackup(db, state.backup);

            // Deletes the state of that migration
            saveState(null);
        };

        // If a previous migration failed
        if (state && state.status === 'failed') {

            // Stops the bot if it failed with this same version, as it would fail again (so the database is kept as it was)
            if (state.version === version) return stop(`The migration of the database to version ${version} failed (${state.error}), so the bot will stop. The database was restored to how it was before it, and the backup is in "${state.backup}". Update the bot to a version that fixes it, or use the previous version again`);

            // Otherwise, deletes the state, so the migration is tried with this version
            saveState(null);
        };

        // Stores the migrations of this version
        const fileNames = fs.readdirSync(migrationsDirectory).filter(fileName => fileName.endsWith('.js')).sort();

        // Stores the migrations applied to the database
        const applied = await db.collection(CHANGELOG_COLLECTION).find({}).toArray();

        // Stores the applied migrations that this version does not know
        const unknown = applied.map(entry => entry.fileName).filter(fileName => !fileNames.includes(fileName));

        // Stops the bot if there are any, as the database belongs to a newer version and using it could lose data
        if (unknown.length > 0) return stop(`The database belongs to a newer version of the bot (it has these migrations, which this version does not know: ${unknown.join(', ')}), so the bot will stop to avoid losing data. Use that version (or a newer one) again, or restore a backup of the database from "${getBackupsDirectory()}"`);

        // Stores the pending migrations
        const pending = fileNames.filter(fileName => !applied.some(entry => entry.fileName === fileName));

        // Aborts if there are no pending migrations
        if (pending.length === 0) return logger.debug('There are no pending migrations');

        // Notifies the backup through the console
        logger.info(`Making a backup of the database before migrating it to version ${version} (${pending.length} pending migrations: ${pending.map(fileName => fileName.replace('.js', '')).join(', ')})`);

        // Makes a backup of the database
        const backup = await createBackup(db, `v${version}`);

        // Notifies where the backup was saved
        logger.info(`The backup of the database was saved in "${backup}"`);

        // Saves that the migration is running, so the backup is restored if the bot stops in the middle
        saveState({ status: 'running', version: version, backup: backup });

        try {

            // Loads the library of the migrations
            const migrateMongo = (await import('migrate-mongo')).default;

            // Loads the settings of the migrations
            migrateMongo.config.set({
                mongodb: { url: '', options: {} },
                migrationsDir: migrationsDirectory,
                changelogCollectionName: CHANGELOG_COLLECTION,
                migrationFileExtension: '.js'
            });

            // Applies the pending migrations
            await migrateMongo.up(db, client);

        } catch (error) {

            // Sends the error to the remote error handler
            require('@sentry/node').captureException(error);

            // Shows the error through the console
            logger.error(`The migration of the database to version ${version} failed, so the database is being restored from its backup: ${error.stack}`);

            // Restores the database to how it was before the migration
            await restoreBackup(db, backup);

            // Saves that the migration failed, so it is not tried again with this version
            saveState({ status: 'failed', version: version, backup: backup, error: error.message });

            // Stops the bot
            return stop('The database was restored to how it was before the migration, and the bot will stop. Update the bot to a version that fixes it, or use the previous version again');
        };

        // Deletes the state of the migration
        saveState(null);

        // Deletes the oldest backups
        await pruneBackups();

        // Notifies the end of the migration through the console
        logger.info(`The database was migrated to version ${version}`);

    } catch (error) {

        // Sends the error to the remote error handler
        require('@sentry/node').captureException(error);

        // Stops the bot, as the database could not be checked, backed up or restored, so it can not be used safely (the state of the migration is kept, so it is handled in the next start)
        return stop(`An error occurred while migrating the database, so the bot will stop to avoid losing data${state && state.backup ? ` (the backup made before the migration is in "${state.backup}")` : ''}: ${error.stack}`);
    };
};
