// Fills the empty database settings of the local configuration with the MongoDB service of the Docker Compose project, and a random password, so they do not have to be set by hand
// It is run by docker/entrypoint.sh before starting the bot (only in Docker Compose), and it does not fill the settings that are set in the environment variables, as they take precedence
// It also writes the user and the password to "database-credentials", next to the local configuration file, from where the MongoDB service reads them to create its user on its first start (as a plain file, so it does not need a MongoDB shell to read them)

// Imports the necessary libraries
import fs from 'fs';                                    // File system
import path from 'path';                                // Paths of the files
import crypto from 'crypto';                            // Generator of random values
import configFile from '../lib/utils/configFile.js';    // Path of the local configuration file

// Stores the path of the local configuration file (in Docker, config.json is a link to data/config.json)
const configPath = configFile();

// Reads the local configuration
const localConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

// Makes sure that it has database settings
if (!localConfig.database) localConfig.database = {};

// Stores the database settings, with the environment variable that sets each one and its default value (the password is generated)
const settings = {
    target: { variable: 'DB_TARGET', value: 'mongodb' },
    port: { variable: 'DB_PORT', value: 27017 },
    authSource: { variable: 'DB_AUTH_SOURCE', value: 'admin' },
    name: { variable: 'DB_NAME', value: 'helpbot' },
    username: { variable: 'DB_USERNAME', value: 'helpbot' },
    password: { variable: 'DB_PASSWORD', value: null }
};

// Stores whether any setting was filled
let filled = false;

// For each of the settings
for (const [key, { variable, value }] of Object.entries(settings)) {

    // Omits it if it is set in its environment variable
    if (process.env[variable] && process.env[variable].length > 0) continue;

    // Omits it if it is set in the local configuration
    if (localConfig.database[key] !== undefined && localConfig.database[key] !== null && String(localConfig.database[key]).length > 0) continue;

    // Fills it with its default value, or with a random password
    localConfig.database[key] = value !== null ? value : crypto.randomBytes(24).toString('base64url');

    // Stores that a setting was filled
    filled = true;
};

// If any setting was filled
if (filled) {

    // Saves the local configuration
    fs.writeFileSync(configPath, JSON.stringify(localConfig, null, 4));

    // Notifies it through the console
    console.log(`Filled the empty database settings of ${configPath}`);
};

// Stores the path of the file of the credentials, next to the real local configuration file (as config.json can be a link)
const credentialsPath = path.join(path.dirname(fs.realpathSync(configPath)), 'database-credentials');

// Stores the user that the bot uses (the one of the environment variable, or the one of the local configuration)
const username = process.env.DB_USERNAME && process.env.DB_USERNAME.length > 0 ? process.env.DB_USERNAME : String(localConfig.database.username || '');

// Stores the password that the bot uses (the one of the environment variable, or the one of the local configuration)
const password = process.env.DB_PASSWORD && process.env.DB_PASSWORD.length > 0 ? process.env.DB_PASSWORD : String(localConfig.database.password || '');

// Writes them to the file of the credentials, one per line, so only its owner can read it
fs.writeFileSync(credentialsPath, `${username}\n${password}\n`, { mode: 0o600 });
