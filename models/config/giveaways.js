// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the giveaways
const schema = new mongoose.Schema({
    docType: {
        type: String,
        default: 'giveaways',
        immutable: true
    },
    // Members and roles that can create and manage the giveaways, besides the owner of the guild and the bot managers
    managers: [String],
    // Who is notified by default to deliver the prizes, when a winner claims it (or wins it, if it does not have to be claimed)
    delivery: {
        // Channel where the notice is sent (empty if it is not sent to a channel)
        channelId: {
            type: String,
            default: ''
        },
        // Members and roles mentioned in the notice of the channel
        mentions: [String],
        // Members who receive the notice by private message
        dmUserIds: [String]
    },
    // Members and roles that can not take part in any giveaway
    blacklist: {
        // Members that can not take part
        users: [String],
        // Roles whose members can not take part
        roles: [String]
    },
    // Values used by default when creating a giveaway
    defaults: {
        // Time that the winners have to claim the prize, in milliseconds (0 if it does not have to be claimed)
        claimTime: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Whether a scheduled event of the server is shown while the giveaway is running
        createEvent: {
            type: Boolean,
            default: false,
            required: true
        },
        // How the winners are announced (replying to the message of the giveaway, or only editing it, for the channels dedicated to the giveaways)
        announceMode: {
            type: String,
            enum: ['reply', 'edit'],
            default: 'reply',
            required: true
        },
        // Duration, in milliseconds
        duration: {
            type: Number,
            default: 86400000,
            min: 60000,
            required: true
        },
        // Amount of winners
        winnersCount: {
            type: Number,
            default: 1,
            min: 1,
            max: 20,
            required: true
        },
        // Minimum time in the server, in milliseconds
        memberAge: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Minimum age of the account, in milliseconds
        accountAge: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Minimum amount of messages sent
        messages: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Minimum time in voice channels, in milliseconds
        voiceTime: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Days in which the messages and the time in voice channels are counted
        activityDays: {
            type: Number,
            default: 30,
            min: 1,
            max: 90,
            required: true
        },
        // Minimum level
        level: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Days without warnings that are required (0 if they are not required)
        warnDays: {
            type: Number,
            default: 0,
            min: 0,
            max: 365,
            required: true
        }
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('giveaways', schema, 'configs');
