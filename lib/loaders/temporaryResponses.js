// Stores how long the temporary responses are shown, in milliseconds
const RESPONSE_DURATION = 10000;

// Stores the colors of the status messages that are temporary (the confirmations and the informations, as the errors and the warnings are kept so they can be read)
const TEMPORARY_COLORS = ['correct', 'secondaryCorrect', 'information'];

// Stores the pending deletions of the original responses, by their interactions
const pendingDeletions = new WeakMap();

// Function to check if the content of a response is only a temporary status message (one or more status embeds of a temporary color, without text, components, files or polls)
function isTemporaryStatus(options) {

    // Returns that it is not, if it is not an object with embeds
    if (!options || typeof options !== 'object' || !Array.isArray(options.embeds) || options.embeds.length === 0) return false;

    // Returns that it is not, if it has text, components, files or a poll
    if (options.content || (options.components && options.components.length > 0) || (options.files && options.files.length > 0) || options.poll) return false;

    // Returns whether all its embeds are status messages of a temporary color
    return options.embeds.every(embed => embed && TEMPORARY_COLORS.includes(embed.statusColor));
};

// Function to check if the options of a new response make it private
function isEphemeral(options) {

    // Returns whether it has the flag of the private messages
    return !!options && typeof options === 'object' && new discord.MessageFlagsBitField(options.flags || 0).has(discord.MessageFlags.Ephemeral);
};

// Function to delete a response of an interaction after a moment, which receives the message, or nothing if it is the original response
function scheduleDeletion(interaction, message = null) {

    // Stores the deletion
    const timeout = setTimeout(() => {

        // Deletes it from the pending ones, if it is the original response
        if (!message) pendingDeletions.delete(interaction);

        // Deletes the response (ignoring the errors, as it can be already deleted or expired)
        (message ? interaction.deleteReply(message) : interaction.deleteReply()).catch(() => null);
    }, RESPONSE_DURATION);

    // Stores it as the pending deletion of the original response, if it is the original response
    if (!message) pendingDeletions.set(interaction, timeout);
};

// Function to cancel the pending deletion of the original response of an interaction, if it has one
function cancelDeletion(interaction) {

    // Cancels it
    clearTimeout(pendingDeletions.get(interaction));

    // Deletes it from the pending ones
    pendingDeletions.delete(interaction);
};

// Exports a function to make temporary the private responses of the interactions that are only a confirmation or an information, so they are deleted after a moment instead of piling up
export function loadTemporaryResponses() {

    // For each type of interaction that can respond
    for (const InteractionClass of [discord.CommandInteraction, discord.MessageComponentInteraction, discord.ModalSubmitInteraction]) {

        // Stores the original functions to respond
        const { reply, editReply, followUp } = InteractionClass.prototype;

        // Replaces the function to respond, so the private status messages are deleted after a moment
        InteractionClass.prototype.reply = async function (options) {

            // Sends the response
            const response = await reply.call(this, options);

            // Schedules its deletion, if it is a private status message
            if (isEphemeral(options) && isTemporaryStatus(options)) scheduleDeletion(this);

            // Returns the response
            return response;
        };

        // Replaces the function to edit the response, so the deletion follows its new content (a private response is kept private when it is edited)
        InteractionClass.prototype.editReply = async function (options) {

            // Sends the edition
            const response = await editReply.call(this, options);

            // If it is the original response
            if (!options || typeof options !== 'object' || !options.message || options.message === '@original') {

                // Cancels its pending deletion, as its content has changed
                cancelDeletion(this);

                // Schedules its deletion again, if it is now a private status message
                if (this.ephemeral && isTemporaryStatus(options)) scheduleDeletion(this);
            };

            // Returns the response
            return response;
        };

        // Replaces the function to send another response, so the private status messages are deleted after a moment
        InteractionClass.prototype.followUp = async function (options) {

            // Sends the response
            const message = await followUp.call(this, options);

            // Schedules its deletion, if it is a private status message
            if (isEphemeral(options) && isTemporaryStatus(options)) scheduleDeletion(this, message);

            // Returns the message
            return message;
        };
    };
};
