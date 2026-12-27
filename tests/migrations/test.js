// Checks that the database of a previous version of the bot is migrated to the current version without losing data
// It generates the database of that version, migrates it, checks it, undoes and redoes the migrations, and checks that a migration that fails restores the database
// For version 8 (which did not use MongoDB), it generates its files and checks that they are imported into an empty database
// Usage: node tests/migrations/test.js <folder of the previous version> (with the database in MONGO_URL, which is emptied)

// Imports the necessary libraries
import fs from 'fs';                                    // File system
import os from 'os';                                    // Operating system, to obtain the temporary folder
import path from 'path';                                // Paths of the files
import { spawnSync } from 'child_process';              // Function to run the other scripts
import { pathToFileURL } from 'url';                    // Function to convert paths into URLs, to import the models
import { MONGO_URL, setGlobalRequire, takeSnapshot, toComparableText, listValues, schemaHasPath } from './utils.js';    // Shared functions of the tests

// Stores the values that the migrations change on purpose, by model and path without positions (like "leveling:rewards.roles"), so they are not reported as lost
const EXPECTED_CHANGES = [];

// Stores the folder of the previous version
const previousDirectory = path.resolve(process.argv[2]);

// Makes "require" available globally, resolving the modules from the current version
setGlobalRequire(process.cwd());

// Stores the temporary folder of the tests, where the backups and the state of the migrations are kept
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'helpbot-migrations-'));

// Stores the environment variables of the scripts (the backups are saved next to the configuration file)
const env = { ...process.env, MONGO_URL: MONGO_URL, CONFIG_FILE: path.join(temporaryDirectory, 'config.json') };

// Stores the problems found
const problems = [];

// Function to show the result of a check, and to store it if it failed
const check = (passed, description) => {

    // Shows the result
    console.log(`${passed ? '✅' : '❌'} ${description}`);

    // Stores the problem, if it failed
    if (!passed) problems.push(description);

    // Returns whether it passed
    return passed;
};

// Function to run a script of the tests, that returns its exit code
const runScript = (fileName, args = []) => {

    // Shows the script that is going to run
    console.log(`\n▶️  ${fileName} ${args.join(' ')}`);

    // Runs the script and returns its exit code
    return spawnSync(process.execPath, [path.join('tests', 'migrations', fileName), ...args], { stdio: 'inherit', env: env }).status;
};

// Function to compare two snapshots of the database, that returns the collections that are different
const compareSnapshots = (first, second, ignoredCollections = []) => {

    // Stores the names of the collections of both snapshots
    const names = [...new Set([...Object.keys(first), ...Object.keys(second)])].filter(name => !ignoredCollections.includes(name));

    // Returns the ones whose documents are different
    return names.filter(name => toComparableText(first[name] || []) !== toComparableText(second[name] || []));
};

// Loads Mongoose, from the current version
const mongoose = require('mongoose');

// Connects to the database
const client = await mongoose.mongo.MongoClient.connect(MONGO_URL);

// Stores the database
const db = client.db();

// Empties the database
await db.dropDatabase();

// Stores the migrations of the current version
const migrations = fs.readdirSync('migrations').filter(fileName => fileName.endsWith('.js')).sort();

// Declares the models of the configurations of the current version, by the type of the documents
const configModels = {};

// Declares the models of the data of the current version, by their collection
const dataModels = {};

// For each kind of model
for (const kind of ['config', 'data']) {

    // For each model of that kind
    for (const fileName of fs.readdirSync(path.join('models', kind)).filter(fileName => fileName.endsWith('.js'))) {

        // Imports the model
        const Model = (await import(pathToFileURL(path.resolve('models', kind, fileName)).href)).default;

        // Stores it by the type of the document, if it is a configuration
        if (kind === 'config') configModels[Model.modelName] = Model;

        // Stores it by its collection, if it is data
        else dataModels[Model.collection.collectionName] = Model;
    };
};

// Function to get the model of a document of a collection
const getModel = (collectionName, document) => collectionName === 'configs' ? configModels[document.docType] : dataModels[collectionName];

// Stores whether the previous version is a version 8, whose files are imported instead of migrated (it has no models, as it did not use MongoDB)
const isV8 = !fs.existsSync(path.join(previousDirectory, 'models'));

// Stores the folder where the files of version 8 are generated
const v8Directory = path.join(temporaryDirectory, 'v8');

// Stores the file where the result of their import is written
const reportFile = path.join(temporaryDirectory, 'import-report.json');

// 1. Generates the files of version 8, if it is that version
if (isV8) check(runScript('seedV8.js', [previousDirectory, v8Directory]) === 0, 'The files of version 8 were generated');

// Otherwise, generates the database of the previous version
else check(runScript('seed.js', [previousDirectory]) === 0, 'The database of the previous version was generated');

// Stores the database before the migration
const before = await takeSnapshot(db);

// Stores the migrations that the previous version had applied
const previouslyApplied = (before.changelog || []).map(entry => entry.fileName);

// Stores the migrations that are pending
const pending = migrations.filter(fileName => !previouslyApplied.includes(fileName));

// 2. Migrates the database, and imports the files of version 8 if it is that version
check(runScript('runMigrations.js', isV8 ? ['--import-v8', v8Directory, '--report', reportFile] : []) === 0, `The database was migrated (${pending.length} pending migrations)${isV8 ? ', and the files of version 8 were imported' : ''}`);

// Stores the database after the migration
const after = await takeSnapshot(db);

// 3. Checks that the changelog has all the migrations of the current version, and only them
check(toComparableText((after.changelog || []).map(entry => entry.fileName).sort()) === toComparableText(migrations), 'The changelog has all the migrations of the current version');

// If the files of version 8 were imported
if (isV8) {

    // Stores the result of the import
    const report = fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : null;

    // Stores the amount of documents of each model that must have been imported
    const expected = JSON.parse(fs.readFileSync(path.join(v8Directory, 'expected.json'), 'utf8'));

    // If the files were imported
    if (check(!!report, 'The importer found the files of version 8 and imported them')) {

        // Checks that every value was imported (or is not imported on purpose)
        check(report.notImported.length === 0, `Every value of version 8 was imported${report.notImported.length > 0 ? ` (not imported: ${report.notImported.join(', ')})` : ''}`);

        // Checks that there were no warnings, like values that could not be imported
        check(report.warnings.length === 0, `The import had no warnings${report.warnings.length > 0 ? ` (${report.warnings.join(' | ')})` : ''}`);

        // Checks that the expected documents were imported
        check(toComparableText(report.counts) === toComparableText(expected.counts), `The expected documents were imported (${Object.entries(report.counts).map(([modelName, count]) => `${count} ${modelName}`).join(', ')})`);

        // Stores the imported scheduled message that was sent as an embed
        const embedMessage = (((after.configs || []).find(document => document.docType === 'scheduledMessages') || {}).configuredMessages || []).find(message => message.channelId === expected.embedMessage.channelId);

        // Checks that its text is the description of the embed, and not the text of the message, as version 8 sent it
        check(!!embedMessage && !embedMessage.content && !!embedMessage.embed && embedMessage.embed.description === expected.embedMessage.description, 'The text of the scheduled message sent as an embed was imported as the description of the embed');

        // Stores the imported configuration of the moderation
        const moderation = (after.configs || []).find(document => document.docType === 'moderation') || {};

        // Checks that its default texts are in the language of version 8, and not in the language that was loaded during the import
        check(toComparableText((moderation.reasons || {}).templates) === toComparableText(expected.reasonTemplates), 'The default texts of the moderation were imported in the language of version 8');
    };
};

// For each collection of the database after the migration (except the changelog)
for (const collectionName of Object.keys(after).filter(name => name !== 'changelog')) {

    // For each of its documents
    for (const document of after[collectionName]) {

        // Stores the model of the document in the current version
        const Model = getModel(collectionName, document);

        // Stores the name of the document in the results
        const documentName = `${collectionName}/${document.docType || document._id}`;

        // Checks that the current version has a model for the document, and omits it otherwise
        if (!check(!!Model, `The document ${documentName} has a model in the current version`)) continue;

        // Validates the document with the model of the current version, as the bot reads it
        const validationError = await Model.hydrate(document).validate().then(() => null, error => error);

        // Checks that it is valid
        check(!validationError, `The document ${documentName} is valid in the current version${validationError ? ` (${Object.values(validationError.errors || {}).map(error => error.message).join('; ') || validationError.message})` : ''}`);

        // Stores the values of the document that the current version does not use
        const unusedValues = Object.keys(listValues(document)).filter(valuePath => !schemaHasPath(Model.schema, valuePath));

        // Warns about them, as a migration may have forgotten to delete them (it does not lose data, so it is not a problem)
        if (unusedValues.length > 0) console.log(`⚠️  The document ${documentName} has values that the current version does not use: ${unusedValues.join(', ')}`);
    };
};

// For each collection of the database before the migration (except the changelog)
for (const collectionName of Object.keys(before).filter(name => name !== 'changelog')) {

    // Stores the documents of the collection after the migration, by their ID
    const afterDocuments = new Map((after[collectionName] || []).map(document => [String(document._id), document]));

    // Checks that no document was lost
    check(before[collectionName].every(document => afterDocuments.has(String(document._id))), `No document of the collection "${collectionName}" was lost (${before[collectionName].length} documents)`);

    // For each document before the migration
    for (const beforeDocument of before[collectionName]) {

        // Stores the document after the migration
        const afterDocument = afterDocuments.get(String(beforeDocument._id));

        // Stores its model in the current version
        const Model = afterDocument ? getModel(collectionName, afterDocument) : null;

        // Omits it, if it was lost or has no model (which was already reported)
        if (!Model) continue;

        // Stores the values of the document after the migration
        const afterValues = listValues(afterDocument);

        // Stores the values that the current version still uses, but that were lost or changed (except the ones changed on purpose)
        const changedValues = Object.entries(listValues(beforeDocument)).filter(([valuePath, value]) => schemaHasPath(Model.schema, valuePath) && afterValues[valuePath] !== value && !EXPECTED_CHANGES.includes(`${Model.modelName}:${valuePath.replace(/\.\d+(?=\.|$)/g, '')}`)).map(([valuePath]) => valuePath);

        // Checks that there are none
        check(changedValues.length === 0, `The values of the document ${collectionName}/${afterDocument.docType || afterDocument._id} were kept${changedValues.length > 0 ? ` (lost or changed: ${changedValues.join(', ')})` : ''}`);
    };
};

// 4. If any migration was applied to the data, undoes them and applies them again, which must leave the database as it was (with version 8 they are applied to the empty database, before the import)
if (pending.length > 0 && !isV8) {

    // Undoes the applied migrations
    check(runScript('runMigrations.js', ['--down', String(pending.length)]) === 0, `The ${pending.length} applied migrations were undone`);

    // Checks that the changelog is back to the one of the previous version
    check(toComparableText(((await takeSnapshot(db)).changelog || []).map(entry => entry.fileName).sort()) === toComparableText([...previouslyApplied].sort()), 'The changelog is back to the one of the previous version');

    // Applies them again
    check(runScript('runMigrations.js') === 0, 'The migrations were applied again');

    // Stores the collections that are different from the first migration (the changelog has new dates)
    const differences = compareSnapshots(after, await takeSnapshot(db), ['changelog']);

    // Checks that there are none
    check(differences.length === 0, `Undoing and applying the migrations again left the database as it was${differences.length > 0 ? ` (different collections: ${differences.join(', ')})` : ''}`);
};

// 5. Checks that a migration that fails restores the database, stops the bot, and is not tried again with the same version

// Stores the folder of the migrations with the failing one
const brokenDirectory = path.join(temporaryDirectory, 'migrations');

// Stores the file where the failing migration records each time it runs
const markerFile = path.join(temporaryDirectory, 'broken-migration-runs.txt');

// Marks the files of the temporary folder as ES modules, as the migrations of the bot are
fs.writeFileSync(path.join(temporaryDirectory, 'package.json'), JSON.stringify({ type: 'module' }));

// Copies the migrations of the current version
fs.cpSync('migrations', brokenDirectory, { recursive: true });

// Adds a migration that changes all the configurations and then fails
fs.writeFileSync(path.join(brokenDirectory, '99991231235959-broken.js'), [
    'import fs from \'fs\';',
    'export async function up(db) {',
    `    fs.appendFileSync(${JSON.stringify(markerFile)}, 'x');`,
    '    await db.collection(\'configs\').updateMany({}, { $set: { brokenMigration: true } });',
    '    await db.collection(\'configs\').deleteOne({ docType: \'system\' });',
    '    throw new Error(\'This migration fails on purpose\');',
    '};',
    'export async function down() {};',
    ''
].join('\n'));

// Stores the database before the failing migration
const beforeBroken = await takeSnapshot(db);

// Runs the failing migration, which must stop the process with an error
check(runScript('runMigrations.js', ['--migrations', brokenDirectory]) === 1, 'The failing migration stopped the bot');

// Checks that the failing migration ran
check(fs.existsSync(markerFile) && fs.readFileSync(markerFile, 'utf8') === 'x', 'The failing migration ran once');

// Checks that the database was restored exactly as it was
check(compareSnapshots(beforeBroken, await takeSnapshot(db)).length === 0, 'The database was restored exactly as it was before the failing migration');

// Starts the bot again with the same version, which must stop without trying the migration again
check(runScript('runMigrations.js', ['--migrations', brokenDirectory]) === 1, 'The bot stopped again when it started with the same version');

// Checks that the migration was not tried again
check(fs.readFileSync(markerFile, 'utf8') === 'x', 'The failing migration was not tried again with the same version');

// Checks that the database was not changed
check(compareSnapshots(beforeBroken, await takeSnapshot(db)).length === 0, 'The database was not changed');

// Disconnects from the database
await client.close();

// Deletes the temporary folder
fs.rmSync(temporaryDirectory, { recursive: true, force: true });

// Shows the summary
console.log(problems.length === 0 ? `\n✅ The migration from ${path.basename(previousDirectory)} passed all the checks` : `\n❌ The migration from ${path.basename(previousDirectory)} failed ${problems.length} checks:\n${problems.map(problem => `  • ${problem}`).join('\n')}`);

// Ends with an error, if any check failed
process.exit(problems.length === 0 ? 0 : 1);
