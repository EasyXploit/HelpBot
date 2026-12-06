// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for a range of dates of the year in which an image is used (it can go from one year to the next, like from December to January)
const scheduleSchema = new mongoose.Schema({
    scheduleId: {
        type: String,
        required: true
    },
    imageId: {
        type: String,
        required: true
    },
    // First and last day, as "MM-DD"
    start: {
        type: String,
        required: true
    },
    end: {
        type: String,
        required: true
    }
});

// Creates a new scheme for the settings of each place where an image is used
const targetSchema = new mongoose.Schema({
    // Image used the rest of the year
    defaultImageId: {
        type: String,
        default: ''
    },
    // Ranges of dates with their own image
    schedules: [scheduleSchema],
    // Image chosen by hand, which is used over the rest until it is deactivated or its end is reached
    manualImageId: {
        type: String,
        default: ''
    },
    manualUntilTimestamp: {
        type: Number,
        default: null
    },
    // Last image applied by the bot, and the reason why the one that should be used could not be applied yet (like a missing boost level)
    appliedImageId: {
        type: String,
        default: ''
    },
    pendingReason: {
        type: String,
        default: ''
    }
}, { _id: false });

// Creates a new scheme for the images of the server and of the bot
const schema = new mongoose.Schema({
    docType: {
        type: String,
        default: 'images',
        immutable: true
    },
    guildIcon: { type: targetSchema, default: () => ({}) },
    guildBanner: { type: targetSchema, default: () => ({}) },
    inviteSplash: { type: targetSchema, default: () => ({}) },
    discoverySplash: { type: targetSchema, default: () => ({}) },
    botAvatar: { type: targetSchema, default: () => ({}) },
    botBanner: { type: targetSchema, default: () => ({}) }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('images', schema, 'configs');
