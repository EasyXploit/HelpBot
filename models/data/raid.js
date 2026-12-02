// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the incidents of the server, which are the waves of accounts detected automatically and the lockdowns made with the command
const raidSchema = new mongoose.Schema({
    raidId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    // Whether it was a wave detected automatically ("raid") or a lockdown started with the command ("lockdown")
    kind: {
        type: String,
        enum: ['raid', 'lockdown'],
        required: true
    },
    // Whether its measures are still applied
    status: {
        type: String,
        enum: ['active', 'ended'],
        default: 'active',
        required: true
    },
    // Member who started it (the bot, if it was detected automatically), the reason and when
    startedById: {
        type: String,
        required: true
    },
    reason: String,
    startedTimestamp: {
        type: Number,
        required: true
    },
    // Moment in which it ends by itself (only for the lockdowns)
    endsTimestamp: Number,
    // Whether a wave was detected while it was active, how many accounts joined in the window when it was detected, and the last moment in which the wave was still going on
    waveDetected: {
        type: Boolean,
        default: false
    },
    waveJoins: Number,
    lastWaveTimestamp: Number,
    // Measures applied, until when the invites are paused, and the verification level before raising it
    invitesPaused: {
        type: Boolean,
        default: false
    },
    invitesPausedUntil: Number,
    raisedVerificationLevel: Number,
    previousVerificationLevel: Number,
    // Accounts that joined while it was active
    members: [{
        userId: String,
        joinedTimestamp: Number,
        createdTimestamp: Number,
        hasAvatar: Boolean
    }],
    // Accounts already banned or kicked from its message
    removedIds: [String],
    // Filter chosen in its message to remove the accounts
    filter: {
        type: String,
        enum: ['all', 'day', 'week', 'noAvatar'],
        default: 'all'
    },
    // Removals of accounts made from its message
    removals: [{
        action: {
            type: String,
            enum: ['ban', 'kick']
        },
        moderatorId: String,
        count: Number,
        timestamp: Number
    }],
    // Message in the channel of the system, where it is managed
    card: {
        channelId: String,
        messageId: String
    },
    // Member who ended it (the bot, if it ended by itself) and when
    endedById: String,
    endedTimestamp: Number
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('raid', raidSchema);
