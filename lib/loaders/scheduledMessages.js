// Stores how often the scheduled messages are checked, in milliseconds
const checkInterval = 60000;

// Function to get the day of the week as the scheduled messages store it (from 1, Monday, to 7, Sunday)
function getWeekDay() {
    return new Date().getDay() || 7;
};

// Function to send a scheduled message, that returns whether it was sent
async function sendScheduledMessage(messageConfig, channel, configuredMessages) {

    // Generates the message to send
    const scheduledMessage = await client.functions.utils.assembleMessage({
        content: messageConfig.content,
        embed: messageConfig.embed,
        actionRows: messageConfig.actionRows
    });

    // Checks if the bot has permission to send messages on the channel
    const missingPermissions = await client.functions.utils.missingPermissions(channel, channel.guild.members.me, ['SendMessages', 'EmbedLinks', 'AttachFiles', 'ReadMessageHistory'], true);

    // If the bot did not have the necessary permissions
    if (missingPermissions) {

        // Disables the scheduled message, and updates the database with the changes
        configuredMessages.find(configuredMessage => configuredMessage.hash === messageConfig.hash).enabled = false;
        await client.functions.db.setConfig('scheduledMessages.configuredMessages', configuredMessages);

        // Informs about the situation, and returns that it was not sent
        logger.warn('The bot didn\'t have sufficient permissions to send a scheduled message in its configured channel, so it has been disabled. The following permissions are needed: Send Messages, Embed Links, Attach Files and Read Message History');
        return false;
    };

    // Sends the message to the specified channel
    const sentMessage = await channel.send(scheduledMessage);

    // Stores the ID of the message and the time of the delivery (updating the previous delivery, if there was one)
    if (await client.functions.db.getData('sent', messageConfig.hash)) await client.functions.db.setData('sent', messageConfig.hash, { messageId: sentMessage.id, lastSentTimestamp: Date.now() });
    else await client.functions.db.genData('sent', { hash: messageConfig.hash, messageId: sentMessage.id, lastSentTimestamp: Date.now() });

    // Returns that it was sent
    return true;
};

// Function to check which scheduled messages have to be sent, and to send them
export async function checkScheduledMessages() {

    // Omits the check if the previous one has not finished yet (as sending messages can take some time)
    if (client.checkingScheduledMessages) return;
    client.checkingScheduledMessages = true;

    try {

        // Stores the scheduled messages, the minimum time between the messages of the same channel, and the deliveries of each message
        const configuredMessages = await client.functions.db.getConfig('scheduledMessages.configuredMessages') || [];
        const minimumTimeBetween = await client.functions.db.getConfig('scheduledMessages.minimumTimeBetween') || 0;
        const deliveries = new Map((await client.functions.db.getData('sent') || []).map(delivery => [delivery.hash, delivery]));

        // Stores the settings of the channels (whether their messages are sent by turns, and how many messages of members there must be between them)
        const channelSettings = new Map((await client.functions.db.getConfig('scheduledMessages.channels') || []).map(settings => [settings.channelId, settings]));

        // Stores the current time and day of the week
        const now = Date.now();
        const weekDay = getWeekDay();

        // Stores the messages that are due, which are the enabled ones that have to be sent today and whose interval has passed since their last delivery
        const dueMessages = configuredMessages.filter(messageConfig => {
            if (!messageConfig.enabled || !messageConfig.hash || !messageConfig.weekDays.includes(weekDay)) return false;
            const delivery = deliveries.get(messageConfig.hash);
            return !delivery || now - delivery.lastSentTimestamp >= messageConfig.interval - 1000;
        });

        // Groups the due messages by channel
        const dueByChannel = new Map();
        for (const messageConfig of dueMessages) dueByChannel.set(messageConfig.channelId, [...(dueByChannel.get(messageConfig.channelId) || []), messageConfig]);

        // For each channel with due messages
        for (const [channelId, channelMessages] of dueByChannel) {

            // Stores the last delivery of any scheduled message in this channel, and omits the channel if the minimum time between messages has not passed since then
            const lastChannelDelivery = configuredMessages.filter(messageConfig => messageConfig.channelId === channelId).map(messageConfig => deliveries.get(messageConfig.hash)).filter(delivery => delivery).sort((a, b) => b.lastSentTimestamp - a.lastSentTimestamp)[0];
            if (lastChannelDelivery && now - lastChannelDelivery.lastSentTimestamp < minimumTimeBetween) continue;

            // Looks for the channel, and omits it if it can not be found
            const channel = await client.functions.utils.fetch('channel', channelId);
            if (!channel) continue;

            // Stores whether the messages of this channel are sent by turns
            const settings = channelSettings.get(channelId);
            const rotation = Boolean(settings && settings.rotation);

            // If they are, omits the channel if not enough messages of members (not bots nor the system) have been written since the last scheduled message
            if (rotation && lastChannelDelivery) {
                const newerMessages = await channel.messages.fetch({ after: lastChannelDelivery.messageId, limit: 100 });
                if (newerMessages.filter(newerMessage => !newerMessage.author.bot && !newerMessage.system).size < settings.messagesBetween) continue;
            };

            // Sorts the messages of the channel by turns (the one sent longest ago first) if they rotate, or by how long they have been waiting otherwise (the ones never sent first in both cases)
            const lastSent = messageConfig => deliveries.get(messageConfig.hash)?.lastSentTimestamp || 0;
            channelMessages.sort((a, b) => rotation ? lastSent(a) - lastSent(b) : lastSent(a) + a.interval - (lastSent(b) + b.interval));

            // Sends the first message that is ready, so only one is sent in each channel at a time
            for (const messageConfig of channelMessages) {

                // If the channel does not rotate, omits the message if its last delivery is still among the last messages of the channel (so it is not repeated if nobody has written since then)
                const delivery = deliveries.get(messageConfig.hash);
                if (!rotation && delivery && messageConfig.minimumMessagesSinceLast > 0) {
                    const lastMessages = await channel.messages.fetch({ limit: Math.min(messageConfig.minimumMessagesSinceLast, 100) });
                    if (lastMessages.has(delivery.messageId)) continue;
                };

                // Sends the message, and stops with this channel if it was sent
                if (await sendScheduledMessage(messageConfig, channel, configuredMessages)) break;
            };
        };

    } catch (error) {

        // Sends an error message to the console
        logger.error(error.stack);

    } finally {

        // Allows the next check
        client.checkingScheduledMessages = false;
    };
};

// Exports a function to load the scheduled messages
export async function loadScheduledMessages() {

    // Stores the scheduled messages configuration
    const configuredMessages = await client.functions.db.getConfig('scheduledMessages.configuredMessages') || [];

    // Stores whether a hash was generated, to save the changes
    let hashGenerated = false;

    // For each of the scheduled messages that still do not have a hash, which identifies its deliveries
    for (const configuredMessage of configuredMessages.filter(configuredMessage => !configuredMessage.hash)) {

        // Generates a MD5 hash from the configuration of the scheduled message and the current time (so two equal messages do not share it)
        configuredMessage.hash = await client.md5(JSON.stringify({ channelId: configuredMessage.channelId, content: configuredMessage.content, embed: configuredMessage.embed, createdTimestamp: Date.now() }) + Math.random());
        hashGenerated = true;
    };

    // Updates the database with the generated hashes
    if (hashGenerated) await client.functions.db.setConfig('scheduledMessages.configuredMessages', configuredMessages);

    // Deletes the deliveries of the scheduled messages that no longer exist
    for (const sent of await client.functions.db.getData('sent') || []) {
        if (!configuredMessages.some(configuredMessage => configuredMessage.hash === sent.hash)) await client.functions.db.delData('sent', sent.hash);
    };

    // Clears the interval of the previous check, if any
    if (client.scheduledMessageIntervals) client.scheduledMessageIntervals.forEach(interval => clearInterval(interval));

    // Checks the scheduled messages now, and then periodically
    await checkScheduledMessages();
    client.scheduledMessageIntervals = [setInterval(checkScheduledMessages, checkInterval)];

    // Sends a notification to the console
    logger.debug('Scheduled messages loading completed');
};
