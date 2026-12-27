// Library to interact with the database
const mongoose = require('mongoose');

// Imports the function to obtain the path of the local configuration file
import configFile from '../../lib/utils/configFile.js';

// Stores the locale configuration from the configuration file
const localeConfig = require(configFile()).locale;

// Stores the default reasons to reject the suggestions, in the configured language
const rejectTemplates = Object.values(require(`./locales/${localeConfig}.json`).models.config.suggestionRejectTemplates);

// Creates a new scheme for the suggestions
const schema = new mongoose.Schema({
    docType: {
        type: String,
        default: 'suggestions',
        immutable: true
    },
    // Channel where the suggestions are published
    channelId: {
        type: String,
        default: ''
    },
    // Whether writing in the channel creates a suggestion
    createFromChannel: {
        type: Boolean,
        default: true,
        required: true
    },
    // Whether the authors can vote their own suggestions
    allowSelfVote: {
        type: Boolean,
        default: false,
        required: true
    },
    // Members and roles that can resolve the suggestions, approving, rejecting, marking as implemented and reopening them (if empty, the ones with the permission to manage messages)
    managers: [String],
    // Members and roles that can moderate the suggestions, removing them as inappropriate (if empty, the ones with the permission to manage messages)
    moderators: [String],
    // Limits to create suggestions
    limits: {
        minLength: {
            type: Number,
            default: 10,
            min: 1,
            max: 2000,
            required: true
        },
        maxLength: {
            type: Number,
            default: 1000,
            min: 1,
            max: 2000,
            required: true
        },
        // Time between the suggestions of the same member, in milliseconds
        cooldown: {
            type: Number,
            default: 600000,
            min: 0,
            required: true
        },
        // Maximum amount of pending suggestions of the same member (0 to not limit it)
        maxPending: {
            type: Number,
            default: 3,
            min: 0,
            required: true
        },
        // Minimum time in the server, in milliseconds
        minMemberAge: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        },
        // Minimum age of the account, in milliseconds
        minAccountAge: {
            type: Number,
            default: 0,
            min: 0,
            required: true
        }
    },
    // Changes of status that are notified to the author
    notifyAuthor: {
        approved: {
            type: Boolean,
            default: true,
            required: true
        },
        rejected: {
            type: Boolean,
            default: true,
            required: true
        },
        implemented: {
            type: Boolean,
            default: true,
            required: true
        },
        removed: {
            type: Boolean,
            default: true,
            required: true
        }
    },
    // Predefined reasons to reject the suggestions
    rejectTemplates: {
        type: [String],
        default: rejectTemplates
    },
    // Suggestions that are deleted when their author is banned
    removeOnBan: {
        type: String,
        enum: ['none', 'pending', 'all'],
        default: 'pending',
        required: true
    },
    // Whether the suggestions in voting of the members who leave the server (or are kicked) are deleted
    removeOnLeave: {
        type: Boolean,
        default: false,
        required: true
    },
    // Whether a thread is opened to discuss each suggestion
    threads: {
        type: Boolean,
        default: false,
        required: true
    },
    // What happens to the message of a suggestion when it is resolved (kept in the channel, or deleted from it, as the old suggestions can be seen with a command)
    resolvedAction: {
        type: String,
        enum: ['keep', 'delete'],
        default: 'keep',
        required: true
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('suggestions', schema, 'configs');
