// Function to publish a giveaway in its channel (when it is created, or when its scheduled start arrives), which counts its duration from now, creates its event of the server if it has to be shown and records it
// Returns its message and whether its event could be created, or nothing if it could not be published (in that case, it is cancelled if it was scheduled)
export default async (giveaway, { moderator = client.user } = {}) => {

    // Looks for the channel of the giveaway
    const channel = await client.functions.utils.fetch('channel', giveaway.channelId);

    // If it no longer exists, or the bot can not send messages in it
    if (!channel || await client.functions.utils.missingPermissions(channel, client.baseGuild.members.me, ['ViewChannel', 'SendMessages', 'EmbedLinks'])) {

        // Cancels it, warning the staff, if it was scheduled
        if (giveaway.status === 'scheduled') await client.functions.giveaways.cancelGiveaway(giveaway, { warning: client.locale.lib.giveaways.publishGiveaway.channelUnavailable });

        // Returns nothing, as it could not be published
        return null;
    };

    // Marks it as running
    giveaway.status = 'running';

    // Stores when it starts
    giveaway.startTimestamp = Date.now();

    // Stores when it ends, counting its duration from now
    giveaway.endTimestamp = Date.now() + giveaway.duration;

    // Saves the giveaway
    await giveaway.save();

    // Publishes it in the channel
    const message = await channel.send(await client.functions.giveaways.renderGiveaway(giveaway)).catch(error => {

        // Warns about the error
        logger.warn(`The giveaway ${giveaway.giveawayId} could not be published: ${error.message}`);

        // Returns nothing, as it could not be published
        return null;
    });

    // If it could not be published, cancels it
    if (!message) {

        // Cancels it, warning the staff
        await client.functions.giveaways.cancelGiveaway(giveaway, { warning: client.locale.lib.giveaways.publishGiveaway.channelUnavailable });

        // Returns nothing, as it could not be published
        return null;
    };

    // Stores its message
    giveaway.messageId = message.id;

    // Saves the giveaway
    await giveaway.save();

    // Records it
    await client.functions.giveaways.logEvent(giveaway, 'started', { moderator: moderator });

    // Creates its event of the server, if it has to be shown, storing whether it could be created
    const eventCreated = giveaway.createEvent ? await client.functions.giveaways.createEvent(giveaway, message.url) : true;

    // Returns its message and whether its event could be created
    return { message: message, eventCreated: eventCreated };
};
