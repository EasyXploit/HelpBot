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
    // Days in which the messages and the time in voice channels are counted (0 if they were not set, which counts all the kept ones)
    activityDays: {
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
    excludedRoles: [String],
    // Members that can not take part
    excludedUsers: [String],
    // Days without warnings that are required (0 if they are not required)
    warnDays: {
        type: Number,
        default: 0
    }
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

// Creates a new schema for who is notified to deliver the prizes
const deliverySchema = new mongoose.Schema({
    // Channel where the notice is sent (empty if it is not sent to a channel)
    channelId: String,
    // Members and roles mentioned in the notice of the channel
    mentions: [String],
    // Members who receive the notice by private message
    dmUserIds: [String]
}, { _id: false });

// Creates a new schema for the deliveries of the prizes of the winners, with the notices sent to deliver them
const deliveryEntrySchema = new mongoose.Schema({
    userId: String,
    // Notices sent (in the channel and by private message), so they can be updated when the prize is delivered
    notices: [{ _id: false, channelId: String, messageId: String }],
    // Moment in which it was delivered, and who delivered it, if it was
    deliveredTimestamp: Number,
    deliveredBy: String,
    // Whether it no longer has to be delivered, as the winner was replaced before
    cancelled: Boolean
}, { _id: false });

// Creates a new schema for the claims of the prize of the winners
const claimSchema = new mongoose.Schema({
    userId: String,
    // Moment until which it can be claimed
    deadline: Number,
    // Moment in which it was claimed, if it was
    claimedTimestamp: Number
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
        enum: ['scheduled', 'running', 'ended', 'cancelled'],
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
    // Time that the winners have to claim the prize, in milliseconds (0 if it does not have to be claimed)
    claimTime: {
        type: Number,
        default: 0
    },
    // Claims of the prize of the winners
    claims: [claimSchema],
    // Private messages that notified the winners, so they can be updated if the winners are replaced
    winnerNotices: [{ _id: false, userId: String, channelId: String, messageId: String }],
    // Who is notified to deliver the prizes
    delivery: {
        type: deliverySchema,
        default: () => ({})
    },
    // Deliveries of the prizes of the winners
    deliveries: [deliveryEntrySchema],
    // Winners who did not claim the prize in time, who can not be drawn again
    forfeited: [String],
    // Recurring giveaway from which it was published, if any
    recurringId: String,
    // Messages with the announcements of the winners, if they were announced replying to the giveaway
    announcementMessageIds: [String],
    // Whether its messages have to be deleted when all its winners have claimed the prize (as a new repetition was published)
    deleteWhenClaimed: Boolean,
    // Draws made
    draws: [drawSchema],
    createdTimestamp: {
        type: Number,
        required: true
    },
    // Duration, in milliseconds, from which the end is calculated when it is published
    duration: Number,
    // When it is published (later than its creation, if it is scheduled)
    startTimestamp: Number,
    endTimestamp: {
        type: Number,
        required: true
    },
    endedTimestamp: Number
});

// Generates a model from the schema and exports it as a module
export default mongoose.model('giveaway', giveawaySchema);
