// Migrates the database of the tests with the current version of the bot, as it does when it starts in production
// Usage: node tests/migrations/runMigrations.js [--migrations <folder of the migrations>] [--down <amount of migrations to undo>] [--import-v8 <folder of version 8> --report <file of the result>]

// Imports the necessary libraries
import fs from 'fs';                                     // File system
import path from 'path';                                 // Paths of the files
import { MONGO_URL, setGlobalRequire } from './utils.js';    // Shared functions of the tests

// Makes "require" available globally, as the bot does
setGlobalRequire(process.cwd());

// Stores the arguments
const args = process.argv.slice(2);

// Stores the folder of the migrations, if another one was provided
const migrationsDirectory = args.includes('--migrations') ? path.resolve(args[args.indexOf('--migrations') + 1]) : undefined;

// Stores the amount of migrations to undo, if they have to be undone
const downCount = args.includes('--down') ? parseInt(args[args.indexOf('--down') + 1]) : 0;

// Stores the folder of version 8, if its files have to be imported after migrating
const v8Directory = args.includes('--import-v8') ? path.resolve(args[args.indexOf('--import-v8') + 1]) : null;

// Stores the file where the result of the import is written
const reportFile = args.includes('--report') ? path.resolve(args[args.indexOf('--report') + 1]) : null;

// Makes a logger available globally, as the bot does
global.logger = { debug: console.log, info: console.log, warn: console.warn, error: console.error };

// Loads Mongoose
const mongoose = require('mongoose');

// Connects to the database
await mongoose.connect(MONGO_URL);

// If migrations have to be undone
if (downCount > 0) {

    // Loads the library of the migrations
    const migrateMongo = (await import('migrate-mongo')).default;

    // Loads the settings of the migrations, as the bot does
    migrateMongo.config.set({ mongodb: { url: '', options: {} }, migrationsDir: path.resolve('migrations'), changelogCollectionName: 'changelog', migrationFileExtension: '.js' });

    // Undoes the last applied migration, as many times as needed
    for (let index = 0; index < downCount; index++) console.log(`Undone the migration ${(await migrateMongo.down(mongoose.connection.db, mongoose.connection.getClient())).join(', ')}`);

// Otherwise
} else {

    // Imports the function of the bot that migrates the database
    const migrate = (await import('../../lib/db/migrate.js')).default;

    // Migrates the database (the function stops the process with an error if the migration can not be done)
    await migrate(mongoose.connection.db, mongoose.connection.getClient(), { migrationsDirectory: migrationsDirectory });

    // If the files of version 8 have to be imported
    if (v8Directory) {

        // Indicates where they are, as the bot finds them
        process.env.V8_DIRECTORY = v8Directory;

        // Imports the function of the bot that imports them
        const importV8 = (await import('../../migrations/v8/import.js')).default;

        // Imports them, storing the result
        const result = await importV8(mongoose.connection.db);

        // Writes the result, if a file was provided
        if (reportFile) fs.writeFileSync(reportFile, JSON.stringify(result || null));
    };
};

// Disconnects from the database
await mongoose.disconnect();
