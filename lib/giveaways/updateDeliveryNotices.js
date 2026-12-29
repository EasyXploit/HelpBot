// Function to update the notices to deliver the prize of a winner of a giveaway (in the channel and in the private messages), when it is delivered or cancelled
export default async (giveaway, entry) => {

    // Generates the notice with its current status
    const notice = await client.functions.giveaways.renderDeliveryNotice(giveaway, entry);

    // For each notice that was sent
    for (const sentNotice of entry.notices) {

        // Looks for its channel (a private one, or one of the server)
        const channel = await client.channels.fetch(sentNotice.channelId).catch(() => null);

        // Looks for its message
        const message = channel ? await channel.messages.fetch(sentNotice.messageId).catch(() => null) : null;

        // Updates it, if it still exists (ignoring the errors, as it can be deleted in the meantime)
        if (message) await message.edit(notice).catch(error => logger.warn(`A notice to deliver the prize of the giveaway ${giveaway.giveawayId} could not be updated: ${error.message}`));
    };
};
