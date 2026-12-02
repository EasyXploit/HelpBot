// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the amount of joins of each hour, which is used to know how many joins are usual in the server
const joinCountSchema = new mongoose.Schema({
    // Hour of the joins, as the amount of hours since 1970
    hour: {
        type: Number,
        required: true,
        unique: true,
        immutable: true
    },
    count: {
        type: Number,
        default: 0
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('joinCount', joinCountSchema);
