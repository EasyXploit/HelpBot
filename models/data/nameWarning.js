// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the warnings of the members with a forbidden name
const nameWarningSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    deadline: {
        type: Number,
        required: true
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('nameWarning', nameWarningSchema);
