// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new schema for the requirements to take part in the repetitions
const requirementsSchema = new mongoose.Schema({
    memberAge: { type: Number, default: 0 },
    accountAge: { type: Number, default: 0 },
    messages: { type: Number, default: 0 },
    voiceTime: { type: Number, default: 0 },
    activityDays: { type: Number, default: 0 },
    level: { type: Number, default: 0 },
    requiredRoles: [String],
    excludedRoles: [String],
    excludedUsers: [String],
    warnDays: { type: Number, default: 0 }
}, { _id: false });

// Creates a new schema for the recurring giveaways, from which a new giveaway is published on each repetition
const recurringGiveawaySchema = new mongoose.Schema({
    recurringId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    status: {
        type: String,
        enum: ['active', 'paused', 'ended'],
        default: 'active',
        required: true
    },
    // Member who created it
    hostId: {
        type: String,
        required: true
    },
    // Settings of the giveaways of each repetition
    template: {
        prize: { type: String, required: true },
        description: String,
        winnersCount: { type: Number, default: 1 },
        // Duration of each repetition, in milliseconds
        duration: { type: Number, required: true },
        channelId: { type: String, required: true },
        requirements: { type: requirementsSchema, default: () => ({}) },
        announceMode: { type: String, enum: ['reply', 'edit'], default: 'reply' },
        createEvent: { type: Boolean, default: false },
        // Time to claim the prize, in milliseconds (0 if it does not have to be claimed)
        claimTime: { type: Number, default: 0 },
        // Who is notified to deliver the prizes (the channel, the members and roles mentioned in it, and the members notified by private message)
        delivery: {
            channelId: String,
            mentions: [String],
            dmUserIds: [String]
        }
    },
    // How often it is repeated (every amount of days, weeks or months)
    frequency: {
        unit: { type: String, enum: ['day', 'week', 'month'], required: true },
        every: { type: Number, default: 1, min: 1 }
    },
    // When the next repetition is published
    nextTimestamp: {
        type: Number,
        required: true
    },
    // Maximum amount of repetitions (0 if it is not limited), and the ones published
    repetitionsLimit: { type: Number, default: 0 },
    repetitionsDone: { type: Number, default: 0 },
    // Moment after which it is not repeated anymore (0 if it is not limited)
    untilTimestamp: { type: Number, default: 0 },
    // Time during which the winners of a repetition can not win the next ones, in milliseconds
    winnerCooldown: { type: Number, default: 0 },
    // Whether the message of the previous repetition is deleted when the next one is published
    deletePrevious: { type: Boolean, default: false },
    // Last giveaway published
    lastGiveawayId: String,
    createdTimestamp: {
        type: Number,
        required: true
    }
});

// Generates a model from the schema and exports it as a module
export default mongoose.model('recurringGiveaway', recurringGiveawaySchema);
