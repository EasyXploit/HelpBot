// Stores the time to wait before updating the message of a giveaway after a member takes part or leaves, in milliseconds, so the changes made at the same time are shown with a single edit
const PARTICIPANTS_DELAY = 3000;

// Stores the pending updates of the messages, by the ID of their giveaways
const pendingUpdates = new Map();

// Function to edit the message of a giveaway
async function editMessage(giveawayId) {

    // Looks for the giveaway again, so the message shows its latest data
    const giveaway = await client.functions.db.getData('giveaway', giveawayId);

    // Aborts if it no longer exists or has no message
    if (!giveaway || !giveaway.messageId) return;

    // Looks for the channel of the message
    const channel = await client.functions.utils.fetch('channel', giveaway.channelId);

    // Looks for the message
    const message = channel ? await client.functions.utils.fetch('message', giveaway.messageId, channel) : null;

    // Aborts if it no longer exists
    if (!message) return;

    // Edits the message
    await message.edit(await client.functions.giveaways.renderGiveaway(giveaway));
};

// Function to update the message of a giveaway, after a short time if it is because of the participants (so several changes are shown with a single edit), or at once otherwise
export default async (giveawayId, { immediate = false } = {}) => {

    // If it has to be done at once
    if (immediate) {

        // Cancels the pending update, if there is one
        clearTimeout(pendingUpdates.get(giveawayId));

        // Deletes it from the pending ones
        pendingUpdates.delete(giveawayId);

        // Edits the message
        return await editMessage(giveawayId);
    };

    // Aborts if there is already a pending update, as it will show this change too
    if (pendingUpdates.has(giveawayId)) return;

    // Schedules the update
    pendingUpdates.set(giveawayId, setTimeout(async () => {

        // Deletes it from the pending ones
        pendingUpdates.delete(giveawayId);

        try {

            // Edits the message
            await editMessage(giveawayId);

        } catch (error) {

            // Logs the error
            logger.error(error.stack);
        };
    }, PARTICIPANTS_DELAY));
};
