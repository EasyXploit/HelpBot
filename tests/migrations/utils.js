// Imports the necessary libraries
import path from 'path';                   // Paths of the files
import { createRequire } from 'module';    // Function to require CommonJS modules

// Stores the address of the database of the tests
export const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/helpbot';

// Function to make "require" available globally, resolving the modules from the folder of a version of the bot (as its models use it to load Mongoose)
export function setGlobalRequire(directory) {

    // Makes "require" available globally, resolving the modules from that folder
    global.require = createRequire(path.join(path.resolve(directory), 'index.js'));
};

// Function to read all the documents of a database, by collection and sorted by their ID
export async function takeSnapshot(db) {

    // Stores the names of the collections, sorted
    const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map(collection => collection.name).sort();

    // Declares the snapshot
    const snapshot = {};

    // For each collection
    for (const name of names) {

        // Reads its documents, sorted by their ID
        snapshot[name] = await db.collection(name).find({}).sort({ _id: 1 }).toArray();
    };

    // Returns the snapshot
    return snapshot;
};

// Function to convert a value to its canonical Extended JSON, which keeps the BSON types (like "Long" or "Decimal128") so they are also compared
export function toExtendedJSON(value) {

    // Returns the value as canonical Extended JSON
    return require('mongoose').mongo.BSON.EJSON.serialize(value, { relaxed: false });
};

// Function to convert a value to text, with the keys of its objects sorted, so two values can be compared regardless of the order of their keys
export function toComparableText(value) {

    // Function to sort the keys of the objects of a value
    const sortKeys = item => {

        // Sorts the items of the arrays
        if (Array.isArray(item)) return item.map(sortKeys);

        // Returns the other values that are not objects as they are
        if (!item || typeof item !== 'object') return item;

        // Returns the object with its keys sorted
        return Object.fromEntries(Object.keys(item).sort().map(key => [key, sortKeys(item[key])]));
    };

    // Returns the text of the value
    return JSON.stringify(sortKeys(toExtendedJSON(value)));
};

// Function to list the values of the last level of a document, by their path (like "rewards.0.roles.1"), as text that can be compared
export function listValues(document) {

    // Declares the list of the values
    const values = {};

    // Function to add the values of an item to the list
    const addValues = (item, prefix) => {

        // Stores whether it is an object or an array with content, which is not a value of a BSON type (that has a single key that starts with "$")
        const isContainer = item && typeof item === 'object' && Object.keys(item).length > 0 && !(!Array.isArray(item) && Object.keys(item).length === 1 && Object.keys(item)[0].startsWith('$'));

        // Adds the value, if it is not a container
        if (!isContainer) return values[prefix] = JSON.stringify(item);

        // Adds the values of each of its keys (or positions)
        for (const key of Object.keys(item)) addValues(item[key], prefix ? `${prefix}.${key}` : key);
    };

    // Adds the values of the document
    addValues(toExtendedJSON(document), '');

    // Returns the list of the values
    return values;
};

// Function to know if a path of a document (like "rewards.0.roles.1") is defined in a schema of Mongoose
export function schemaHasPath(schema, documentPath) {

    // Stores the parts of the path
    const parts = documentPath.split('.');

    // For each of the beginnings of the path, from the longest to the shortest
    for (let length = parts.length; length > 0; length--) {

        // Looks for the definition of that beginning in the schema
        const schemaType = schema.path(parts.slice(0, length).join('.'));

        // Continues with the next beginning, if it is not defined
        if (!schemaType) continue;

        // Stores the rest of the path
        let rest = parts.slice(length);

        // Omits the position of the item, if it is an array
        if (schemaType.instance === 'Array' && rest.length > 0 && /^\d+$/.test(rest[0])) rest = rest.slice(1);

        // Returns that it is defined, if there is nothing left
        if (rest.length === 0) return true;

        // Returns whether the rest is defined in its own schema, if it has one (like the items of an array of objects)
        if (schemaType.schema) return schemaHasPath(schemaType.schema, rest.join('.'));

        // Returns that it is defined if it allows any content, or that it is not otherwise
        return schemaType.instance === 'Mixed';
    };

    // Returns that it is not defined
    return false;
};
