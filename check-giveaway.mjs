// Temporary script to show the dates and the event of a giveaway (delete it after using it)
import fs from 'fs';
import mongoose from 'mongoose';

// Reads the settings of the database the same way as the bot (the environment variables first, and the configuration file otherwise)
const database = JSON.parse(fs.readFileSync(process.env.CONFIG_FILE || './config.json', 'utf-8')).database || {};
const setting = (variable, key) => process.env[variable] && process.env[variable].length > 0 ? process.env[variable] : database[key];

// Connects to the database
await mongoose.connect(`mongodb://${setting('DB_TARGET', 'target')}:${setting('DB_PORT', 'port')}/${setting('DB_NAME', 'name')}`, { authSource: setting('DB_AUTH_SOURCE', 'authSource'), user: setting('DB_USERNAME', 'username'), pass: setting('DB_PASSWORD', 'password') });

// Ends the time to claim the prizes that have not been claimed yet, if it was asked (like "node check-giveaway.mjs <ID> expire")
if (process.argv[3] === 'expire') console.log(await mongoose.connection.db.collection('giveaways').updateOne({ giveawayId: process.argv[2] }, { $set: { 'claims.$[claim].deadline': 0 } }, { arrayFilters: [{ 'claim.claimedTimestamp': null }] }));

// Makes the next repetition of a recurring giveaway be published at once, if it was asked (like "node check-giveaway.mjs <recurring ID> next")
if (process.argv[3] === 'next') console.log(await mongoose.connection.db.collection('recurringgiveaways').updateOne({ recurringId: process.argv[2] }, { $set: { nextTimestamp: 0 } }));

// Looks for the giveaway
const giveaway = await mongoose.connection.db.collection('giveaways').findOne({ giveawayId: process.argv[2] });

// Shows its fields, with the dates in a readable way
const date = timestamp => timestamp ? new Date(timestamp).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' }) : timestamp;
console.log(giveaway ? { createEvent: giveaway.createEvent, eventId: giveaway.eventId, duration: `${giveaway.duration / 1000}s`, created: date(giveaway.createdTimestamp), start: date(giveaway.startTimestamp), end: date(giveaway.endTimestamp), ended: date(giveaway.endedTimestamp), claims: giveaway.claims, forfeited: giveaway.forfeited } : 'Not found');

// Disconnects
await mongoose.disconnect();
