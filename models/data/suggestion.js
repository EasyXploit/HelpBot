// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new schema for the actions of the staff on each suggestion
const historyEntrySchema = new mongoose.Schema({
    action: {
        type: String,
        enum: ['approved', 'rejected', 'implemented', 'removed', 'reopened'],
        required: true
    },
    memberId: {
        type: String,
        required: true
    },
    reason: String,
    // Sanction applied to the author, when it was removed as inappropriate
    sanction: String,
    timestamp: {
        type: Number,
        required: true
    }
});

// Creates a new schema for the suggestions
const suggestionSchema = new mongoose.Schema({
    suggestionId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    authorId: {
        type: String,
        required: true,
        immutable: true
    },
    content: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'implemented', 'removed'],
        default: 'pending',
        required: true
    },
    // Message of the suggestion in the suggestions channel
    message: {
        channelId: String,
        messageId: String
    },
    // Members who voted in favor and against (only one vote per member)
    votes: {
        up: [String],
        down: [String]
    },
    // Reason of the last change of status, shown on the suggestion
    reason: String,
    // Actions of the staff on the suggestion
    history: [historyEntrySchema],
    createdTimestamp: {
        type: Number,
        required: true
    },
    resolvedTimestamp: Number
});

// Generates a model from the schema and exports it as a module
export default mongoose.model('suggestion', suggestionSchema);
