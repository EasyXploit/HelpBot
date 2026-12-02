
// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the ban, which records who made it, and when it expires if it is temporary
const banSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true, 
        unique: true,
        immutable: true
    },
    moderatorId: {
        type: String,
        required: true
    },
    // Moment in which the ban expires (none if it is permanent)
    untilTimestamp: {
        type: Number,
        default: null
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('ban', banSchema);
