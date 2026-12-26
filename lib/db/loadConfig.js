// Stores the configuration documents loaded in memory (or being loaded), by their name
const loadedConfigs = {};

// Function to convert a configuration document to a plain object, to read its values
function toPlainObject(configDoc) {

    // Returns the document as a plain object, with the maps converted to objects
    return configDoc.toObject({ flattenMaps: true });
};

// Function to add to a stored document the immutable values that it is missing, which returns the document again with them (or the same one, if none was missing)
// Mongoose does not add the default values of the immutable fields to the documents that already exist, so for example a command added in a newer version would not have its module
async function fillImmutableDefaults(ConfigModel, configDoc) {

    // Declares the missing immutable values that have a default one
    const missing = {};

    // Stores the missing immutable values that have a default one
    ConfigModel.schema.eachPath((path, schemaType) => {

        // Stores the options of the field
        const options = schemaType.options || {};

        // Stores the default value, if the field is immutable and the document does not have it
        if (options.immutable && options.default !== undefined && configDoc.get(path) === undefined) missing[path] = typeof options.default === 'function' ? options.default() : options.default;
    });

    // Returns the same document if nothing is missing
    if (Object.keys(missing).length === 0) return configDoc;

    // Writes them directly in the database (Mongoose does not allow changing immutable fields)
    await ConfigModel.collection.updateOne({ _id: configDoc._id }, { $set: missing });

    // Returns the document again
    return await ConfigModel.findOne({ _id: configDoc._id }).exec();
};

// Function to obtain a configuration document from memory, loading it from the database (or generating it) the first time it is requested
// Returns an entry with the document, a plain copy of it to read its values, and the queue of its pending writes (or null if it could not be loaded)
export default async (configName) => {

    // If the document is not loaded or being loaded
    if (!loadedConfigs[configName]) {

        // Stores the load of the document, so it is only loaded once when it is requested several times at once
        loadedConfigs[configName] = (async () => {

            // Imports the corresponding script to the required model
            const ConfigModel = (await import(`../../models/config/${configName}.js`)).default;

            // Looks for the configuration document by its model and name, or generates it if it does not exist
            let configDoc = await ConfigModel.findOne({ docType: configName }).exec() || await (await import('./genConfig.js')).default(configName);

            // Adds the immutable values that the document is missing, like the module of a new command
            if (configDoc) configDoc = await fillImmutableDefaults(ConfigModel, configDoc);

            // If the document could not be loaded nor generated, throws an error (so it is tried again the next time)
            if (!configDoc) throw new Error(`The configuration document "${configName}" could not be loaded`);

            // Returns the entry of the document
            return { model: ConfigModel, doc: configDoc, plain: toPlainObject(configDoc), writes: Promise.resolve() };
        })();

        // If the document could not be loaded, forgets the load, so it is tried again the next time
        loadedConfigs[configName].catch(() => delete loadedConfigs[configName]);
    };

    // Returns the entry of the document
    return await loadedConfigs[configName];
};

// Function to change a value of a configuration document and save it, one write after another (as a document can not be saved twice at once)
// Returns the new value, or null if the key does not exist in the document
export async function writeConfig(configName, keys, newValue) {

    // Stores the entry of the document
    const entry = await loadedConfigs[configName];

    // Adds the write to the queue of the document
    const write = entry.writes.then(async () => {

        // Stores the iterated step
        let step = entry.doc;

        // For each of the keys of the route, returns null if it does not exist
        for (const key of keys) {

            // Moves to the next step, if it exists
            if (typeof step === 'object' && step !== null && key in step) step = step[key];
            else return null;
        };

        try {

            // Changes the value of the key provided
            entry.doc.set(keys.join('.'), newValue);

            // Saves the document with the changes
            await entry.doc.save();

        } catch (error) {

            // Reloads the document from the database, so the memory does not keep a change that was not saved (or forgets it, if it can not be reloaded)
            try {

                // Reloads the document from the database
                entry.doc = await entry.model.findOne({ docType: configName }).exec();

                // Updates its plain copy
                entry.plain = toPlainObject(entry.doc);
            } catch (reloadError) {

                // Forgets the document, so it is loaded again the next time
                delete loadedConfigs[configName];
            };

            // Throws the error of the write
            throw error;
        };

        // Updates the plain copy of the document
        entry.plain = toPlainObject(entry.doc);

        // Returns the new value
        return newValue;
    });

    // Keeps the queue going, even if this write fails
    entry.writes = write.catch(() => {});

    // Returns the result of the write
    return await write;
};
