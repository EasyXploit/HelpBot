// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new schema for the requirements to take part in a giveaway
const requirementsSchema = new mongoose.Schema({
    // Minimum time in the server, in milliseconds
    memberAge: {
        type: Number,
        default: 0
    },
    // Minimum age of the account, in milliseconds
    accountAge: {
        type: Number,
        default: 0
    },
    // Minimum amount of messages sent
    messages: {
        type: Number,
        default: 0
    },
    // Minimum time in voice channels, in milliseconds
    voiceTime: {
        type: Number,
        default: 0
    },
    // Minimum level
    level: {
        type: Number,
        default: 0
    },
    // Roles of which the member has to have at least one
    requiredRoles: [String],
    // Roles that can not take part
    excludedRoles: [String]
}, { _id: false });

// Creates a new schema for the draws of a giveaway
const drawSchema = new mongoose.Schema({
    // Members who won in the draw
    winners: [String],
    // Member who made the draw (the bot, if it was made when the giveaway ended by itself)
    memberId: String,
    // Whether it was a new draw of a giveaway that had already ended
    reroll: Boolean,
    timestamp: Number
}, { _id: false });

// Creates a new schema for the giveaways
const giveawaySchema = new mongoose.Schema({
    giveawayId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    status: {
        type: String,
        enum: ['running', 'ended', 'cancelled'],
        default: 'running',
        required: true
    },
    prize: {
        type: String,
        required: true
    },
    description: String,
    winnersCount: {
        type: Number,
        default: 1,
        min: 1,
        required: true
    },
    // Member who created the giveaway
    hostId: {
        type: String,
        required: true
    },
    // Message of the giveaway
    channelId: String,
    messageId: String,
    requirements: {
        type: requirementsSchema,
        default: () => ({})
    },
    // How the winners are announced (replying to the message of the giveaway, or only editing it)
    announceMode: {
        type: String,
        enum: ['reply', 'edit'],
        default: 'reply',
        required: true
    },
    // Whether a scheduled event of the server is shown while the giveaway is running, and its ID
    createEvent: {
        type: Boolean,
        default: false
    },
    eventId: String,
    // Members who take part
    participants: [String],
    // Current winners
    winners: [String],
    // Draws made
    draws: [drawSchema],
    createdTimestamp: {
        type: Number,
        required: true
    },
    endTimestamp: {
        type: Number,
        required: true
    },
    endedTimestamp: Number
});

// Generates a model from the schema and exports it as a module
export default mongoose.model('giveaway', giveawaySchema);
