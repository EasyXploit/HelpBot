// Imports the necessary libraries
import fs from 'fs';        // File system
import path from 'path';    // Paths of the files

// Number of backups that are kept (the oldest ones are deleted)
const KEPT_BACKUPS = 5;

// Number of documents inserted at once when a backup is restored
const RESTORE_BATCH_SIZE = 500;

// Function to get the folder of the backups, which is next to the local configuration file when it is in its own folder (like the data volume of Docker), or in the "data" folder otherwise
export function getBackupsDirectory() {

    // Stores the folder that contains the backups folder
    const baseDirectory = process.env.CONFIG_FILE && process.env.CONFIG_FILE.length > 0 ? path.dirname(path.resolve(process.env.CONFIG_FILE)) : path.resolve('data');

    // Returns the backups folder
    return path.join(baseDirectory, 'backups');
};

// Function to get the names of the collections of the database, without the ones of the system
async function getCollectionNames(db) {

    // Stores the collections of the database
    const collections = await db.listCollections({}, { nameOnly: true }).toArray();

    // Returns their names, omitting the ones of the system
    return collections.map(collection => collection.name).filter(name => !name.startsWith('system.'));
};

// Exports a function to copy all the collections of the database to a new folder, with a file for each one in the format of mongodump (so it can also be restored with mongorestore), which returns the folder
export async function createBackup(db, label) {

    // Stores the library to encode the documents
    const { BSON } = require('mongoose').mongo;

    // Stores the folder of the backup, named after the moment and the label
    const directory = path.join(getBackupsDirectory(), `${new Date().toISOString().replace(/[:.]/g, '-')}_${label}`);

    // Creates the folder of the backup
    await fs.promises.mkdir(directory, { recursive: true });

    // Creates an object to store the number of documents of each collection
    const counts = {};

    // For each collection of the database
    for (const name of await getCollectionNames(db)) {

        // Opens the file of the collection
        const stream = fs.createWriteStream(path.join(directory, `${name}.bson`));

        // Creates a counter of the documents written
        let count = 0;

        // For each document of the collection
        for await (const document of db.collection(name).find({})) {

            // Writes the document to the file, waiting for the file to accept more data if its buffer is full
            if (!stream.write(BSON.serialize(document))) await new Promise(resolve => stream.once('drain', resolve));

            // Counts the document
            count++;
        };

        // Closes the file, waiting until all the data has been written
        await new Promise((resolve, reject) => stream.end(error => error ? reject(error) : resolve()));

        // Stores the number of documents of the collection
        counts[name] = count;
    };

    // Writes the summary of the backup at the end, so a folder without it is an incomplete backup
    await fs.promises.writeFile(path.join(directory, 'backup.json'), JSON.stringify({ label: label, createdTimestamp: Date.now(), collections: counts }, null, 4));

    // Returns the folder of the backup
    return directory;
};

// Exports a function to restore the database to the state of a backup, which replaces the documents of its collections and deletes the collections created after it
export async function restoreBackup(db, directory) {

    // Stores the library to decode the documents
    const { BSON } = require('mongoose').mongo;

    // Stores the summary of the backup (the backup is not complete without it, so reading it fails if it is missing)
    const summary = JSON.parse(await fs.promises.readFile(path.join(directory, 'backup.json'), 'utf8'));

    // Stores the collections that the database has now
    const currentCollections = await getCollectionNames(db);

    // Deletes the collections that did not exist when the backup was made
    for (const name of currentCollections) if (!Object.hasOwn(summary.collections, name)) await db.collection(name).drop();

    // For each collection of the backup, and its number of documents
    for (const [name, count] of Object.entries(summary.collections)) {

        // Reads the file of the collection
        const data = await fs.promises.readFile(path.join(directory, `${name}.bson`));

        // Creates an array to store its documents
        const documents = [];

        // Goes through the file, where the documents are stored one after the other
        for (let offset = 0; offset < data.length;) {

            // Stores the size of the document, which is at its beginning
            const size = data.readInt32LE(offset);

            // Decodes the document, keeping the exact types of its values
            documents.push(BSON.deserialize(data.subarray(offset, offset + size), { promoteValues: false, promoteBuffers: false }));

            // Moves to the next document
            offset += size;
        };

        // Throws an error if the file does not have all the documents of the collection
        if (documents.length !== count) throw new Error(`The backup of the "${name}" collection has ${documents.length} documents instead of ${count}`);

        // Deletes the current documents of the collection (keeping the collection, so its indexes are kept too)
        await db.collection(name).deleteMany({});

        // Inserts the documents of the backup, in batches
        for (let index = 0; index < documents.length; index += RESTORE_BATCH_SIZE) await db.collection(name).insertMany(documents.slice(index, index + RESTORE_BATCH_SIZE), { ordered: true });
    };
};

// Exports a function to delete the oldest backups, keeping only the most recent ones
export async function pruneBackups() {

    // Stores the backups folder
    const backupsDirectory = getBackupsDirectory();

    // Aborts if there are no backups yet
    if (!fs.existsSync(backupsDirectory)) return;

    // Stores the entries of the backups folder
    const entries = await fs.promises.readdir(backupsDirectory, { withFileTypes: true });

    // Stores the folders of the backups, from the oldest to the newest (their names start with the moment they were made)
    const directories = entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

    // Deletes all of them except the most recent ones
    for (const name of directories.slice(0, Math.max(0, directories.length - KEPT_BACKUPS))) await fs.promises.rm(path.join(backupsDirectory, name), { recursive: true, force: true });
};
