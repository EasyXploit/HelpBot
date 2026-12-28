// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new schema for the activity of each member on each day, so the requirements of the giveaways can count only the recent activity
const dailyActivitySchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true
    },
    // Day of the activity, in the time zone of the bot (like "2027-01-05")
    day: {
        type: String,
        required: true
    },
    // Messages sent on that day
    messages: {
        type: Number,
        default: 0
    },
    // Time in voice channels on that day, in milliseconds
    voiceTime: {
        type: Number,
        default: 0
    }
});

// Generates a model from the schema and exports it as a module
export default mongoose.model('dailyActivity', dailyActivitySchema);
