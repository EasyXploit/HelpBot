// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the images that the bot puts on the server and on itself (logos, banners and backgrounds), stored so they can be applied again at any time
const imageSchema = new mongoose.Schema({
    imageId: {
        type: String,
        required: true,
        unique: true,
        immutable: true
    },
    // Where the image is used ("guildIcon", "guildBanner", "inviteSplash", "discoverySplash", "botAvatar" or "botBanner")
    target: {
        type: String,
        required: true,
        immutable: true
    },
    // Name to choose it in the commands
    name: {
        type: String,
        required: true
    },
    // Type of the file, its content, and whether it is animated
    contentType: {
        type: String,
        required: true
    },
    data: {
        type: Buffer,
        required: true
    },
    animated: {
        type: Boolean,
        default: false
    },
    // Member who uploaded it and when
    uploadedById: String,
    uploadedTimestamp: {
        type: Number,
        required: true
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('image', imageSchema);
