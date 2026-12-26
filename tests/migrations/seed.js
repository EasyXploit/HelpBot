// Generates the database of a previous version of the bot, with its own models, as the bot would have left it
// Every configuration has values that are not the default ones, and every collection has documents with all their fields filled, so the tests can check that they are kept
// Usage: node tests/migrations/seed.js <folder of the previous version> [--dry-run (only generates and checks the documents, without a database)]

// Imports the necessary libraries
import fs from 'fs';                                     // File system
import path from 'path';                                 // Paths of the files
import { pathToFileURL } from 'url';                     // Function to convert paths into URLs, to import the models
import lodash from 'lodash';                             // Utilities to read and write nested keys
import { MONGO_URL, setGlobalRequire } from './utils.js';    // Shared functions of the tests

// Stores the folder of the previous version
const appDirectory = path.resolve(process.argv[2]);

// Stores whether the documents are only generated and checked
const dryRun = process.argv.includes('--dry-run');

// Makes "require" resolve the modules from the previous version, so its models use its own version of Mongoose
setGlobalRequire(appDirectory);

// Loads the Mongoose of the previous version
const mongoose = require('mongoose');

// Function to get the values to try in a field of a type, in order, until one passes the validation of the model
function getCandidates(schemaType, index, defaultValue) {

    // Stores the allowed values, if the field only allows some of them
    const enumValues = schemaType.enumValues || (schemaType.options && Array.isArray(schemaType.options.enum) ? schemaType.options.enum : null);

    // Returns the allowed values, starting by the ones that are not the default one
    if (enumValues && enumValues.length > 0) return [...enumValues.filter(value => value !== defaultValue), defaultValue].filter(value => value !== undefined);

    // Depending on the type of the field
    switch (schemaType.instance) {

        // If it is a text
        case 'String':

            // Returns texts of different formats (as some fields only allow IDs, links or colors)
            return [`Seed text ${index}`, `10000000000000000${index}`, `https://example.com/${index}`, `#00000${index}`, `${index}`];

        // If it is a number
        case 'Number': {

            // Stores the minimum of the field
            const minimum = schemaType.options.min !== undefined ? Number(Array.isArray(schemaType.options.min) ? schemaType.options.min[0] : schemaType.options.min) : null;

            // Stores the maximum of the field
            const maximum = schemaType.options.max !== undefined ? Number(Array.isArray(schemaType.options.max) ? schemaType.options.max[0] : schemaType.options.max) : null;

            // Returns numbers different from the default one, and the limits of the field (without repeating them)
            return [...new Set([typeof defaultValue === 'number' ? defaultValue + index + 1 : index + 1, minimum !== null ? minimum + index : null, maximum, index, 1, 0].filter(value => value !== null && !isNaN(value)))];
        };

        // If it is a boolean
        case 'Boolean':

            // Returns the opposite of the default value
            return [defaultValue === true ? false : true];

        // If it is a date
        case 'Date':

            // Returns a date of the past
            return [new Date(Date.UTC(2021, 0, index + 1))];

        // If it is an ID
        case 'ObjectId':
        case 'ObjectID':

            // Returns a new ID
            return [new mongoose.Types.ObjectId()];

        // If it is binary data
        case 'Buffer':

            // Returns some binary data
            return [Buffer.from(`Seed data ${index}`)];

        // If the field allows any content
        case 'Mixed':

            // Returns an object
            return [{ seed: index }];

        // If it is any other type
        default:

            // Returns no values, so the field is left with its default value
            return [];
    };
};

// Function to generate the content of a document of a schema, with all its fields filled, that also stores the values to try in each field
function generateContent(schema, index, defaults, candidates, prefix = '') {

    // Declares the content
    const content = {};

    // For each field of the schema
    schema.eachPath((fieldPath, schemaType) => {

        // Omits the internal fields
        if (['_id', '__v', 'docType'].includes(fieldPath)) return;

        // Stores the full path of the field in the document
        const fullPath = prefix ? `${prefix}.${fieldPath}` : fieldPath;

        // Stores the default value of the field
        const defaultValue = lodash.get(defaults, fullPath);

        // Omits the fields that can not be changed and have a default value, as the bot never changes them
        if (schemaType.options && schemaType.options.immutable && defaultValue !== undefined) return;

        // If it is an array of objects, adds an object with all its fields filled
        if (schemaType.$isMongooseDocumentArray) return lodash.set(content, fieldPath, [generateContent(schemaType.schema, index, defaults, candidates, `${fullPath}.0`)]);

        // If it is a nested object with its own schema, fills all its fields
        if (schemaType.schema) return lodash.set(content, fieldPath, generateContent(schemaType.schema, index, defaults, candidates, fullPath));

        // If it is an array of values, adds a value of its type
        if (schemaType.instance === 'Array') {

            // Stores the type of the values of the array
            const itemType = schemaType.caster || schemaType.embeddedSchemaType;

            // Stores the values to try in the first item
            candidates[`${fullPath}.0`] = { values: itemType ? getCandidates(itemType, index) : [], position: 0, required: false };

            // Adds the item, if there is any value to try
            if (candidates[`${fullPath}.0`].values.length > 0) lodash.set(content, fieldPath, [candidates[`${fullPath}.0`].values[0]]);

            // Ends with the field
            return;
        };

        // Stores the values to try in the field
        candidates[fullPath] = { values: getCandidates(schemaType, index, defaultValue), position: 0, required: !!(schemaType.options && schemaType.options.required) };

        // Sets the first value, if there is any
        if (candidates[fullPath].values.length > 0) lodash.set(content, fieldPath, candidates[fullPath].values[0]);
    });

    // Returns the content
    return content;
};

// Function to generate a document of a model, with all its fields filled with values that pass its validation
async function generateDocument(Model, index) {

    // Stores the default values of the model
    const defaults = new Model().toObject();

    // Declares the values to try in each field
    const candidates = {};

    // Generates the content of the document
    const content = generateContent(Model.schema, index, defaults, candidates);

    // Tries to validate the document, changing the values that do not pass the validation, up to a limit of attempts
    for (let attempt = 0; attempt < 100; attempt++) {

        // Generates the document
        const document = new Model(content);

        // Validates it, storing the error if it is not valid
        const error = await document.validate().then(() => null, validationError => validationError);

        // Returns it, if it is valid
        if (!error) return document;

        // For each field that did not pass the validation
        for (const fieldPath of Object.keys(error.errors)) {

            // Stores the values to try in the field
            const fieldCandidates = candidates[fieldPath];

            // Stores the next value to try
            const nextValue = fieldCandidates ? fieldCandidates.values[++fieldCandidates.position] : undefined;

            // Sets the next value, if there is one
            if (nextValue !== undefined) lodash.set(content, fieldPath, nextValue);

            // Leaves the field empty, if it is not required
            else if (!fieldCandidates || !fieldCandidates.required) lodash.unset(content, fieldPath);

            // Otherwise, throws an error, as the document can not be generated
            else throw new Error(`No valid value could be generated for the field "${fieldPath}" of the model "${Model.modelName}": ${error.errors[fieldPath].message}`);
        };
    };

    // Throws an error, as the document could not be validated
    throw new Error(`A valid document of the model "${Model.modelName}" could not be generated`);
};

// Connects to the database, if the documents have to be saved
if (!dryRun) await mongoose.connect(MONGO_URL);

// For each kind of model (the configurations are a single document of each model, and the data can have many)
for (const [kind, documentsPerModel] of [['config', 1], ['data', 2]]) {

    // For each model of that kind
    for (const fileName of fs.readdirSync(path.join(appDirectory, 'models', kind)).filter(fileName => fileName.endsWith('.js')).sort()) {

        // Imports the model
        const Model = (await import(pathToFileURL(path.join(appDirectory, 'models', kind, fileName)).href)).default;

        // For each document to generate
        for (let index = 1; index <= documentsPerModel; index++) {

            // Generates the document
            const document = await generateDocument(Model, index);

            // Saves it, if the documents have to be saved
            if (!dryRun) await document.save();
        };

        // Shows the generated documents
        console.log(`Generated ${documentsPerModel} document(s) of the model "${Model.modelName}"`);
    };
};

// Stores the migrations of the previous version, which the bot applied when it created the database
const migrations = fs.existsSync(path.join(appDirectory, 'migrations')) ? fs.readdirSync(path.join(appDirectory, 'migrations')).filter(fileName => fileName.endsWith('.js')).sort() : [];

// If the documents have to be saved
if (!dryRun) {

    // Records the migrations as applied, in order
    if (migrations.length > 0) await mongoose.connection.db.collection('changelog').insertMany(migrations.map((fileName, index) => ({ fileName: fileName, appliedAt: new Date(Date.UTC(2020, 0, 1, 0, index)) })));

    // Disconnects from the database
    await mongoose.disconnect();
};

// Shows the applied migrations
console.log(`Recorded ${migrations.length} applied migration(s)${migrations.length > 0 ? `: ${migrations.join(', ')}` : ''}`);
