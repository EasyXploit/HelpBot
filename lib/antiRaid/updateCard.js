// Stores the incidents whose message will be updated after a moment
const pendingUpdates = new Set();

// Function to get the content that mentions the configured roles and members, or nothing if there are none
async function getMentions(text) {

    // Gets the configured mentions
    const mentions = await client.functions.db.getConfig('moderation.antiRaid.mentions') || [];

    // Returns only the text, if there are none
    if (mentions.length === 0) return text ? { content: text } : {};

    // Stores the mentioned roles
    const roles = mentions.filter(id => client.baseGuild.roles.cache.has(id));

    // Stores the mentioned users
    const users = mentions.filter(id => !roles.includes(id));

    // Returns the mentions, followed by the text
    return { content: `${mentions.map(id => roles.includes(id) ? `<@&${id}>` : `<@${id}>`).join(' ')}${text ? ` ${text}` : ''}`, allowedMentions: { roles: roles, users: users } };
};

// Function to send or update the message of an incident in the channel of the system, if it has one
// If "delayed" is true, it is updated after a few seconds with the latest data (so it is not edited with every join)
// If "mention" is true, the configured roles and members are mentioned (in the message if it is new, or in a reply to it, as the edits do not notify)
export default async (incident, { delayed = false, mention = false } = {}) => {

    // If it has to be delayed
    if (delayed) {

        // Aborts if an update is already pending
        if (pendingUpdates.has(incident.raidId)) return;

        // Marks that an update is pending
        pendingUpdates.add(incident.raidId);

        // Updates it after a few seconds, with the latest data
        setTimeout(async () => {

            // Marks that the update is no longer pending
            pendingUpdates.delete(incident.raidId);

            // Gets the latest data of the incident
            const latest = await client.functions.db.getData('raid', incident.raidId);

            // Updates its message, if it still exists
            if (latest) await client.functions.antiRaid.updateCard(latest).catch(error => logger.error(error.stack));
        }, 5000);

        // Returns, as it will be updated later
        return;
    };

    try {

        // Generates the message
        const payload = await client.functions.antiRaid.renderCard(incident);

        // If it already has a message, tries to edit it, and returns if it could
        if (incident.card && incident.card.messageId) {

            // Looks for the channel of the message
            const cardChannel = await client.functions.utils.fetch('channel', incident.card.channelId);

            // Looks for the message
            const cardMessage = cardChannel ? await client.functions.utils.fetch('message', incident.card.messageId, cardChannel) : null;

            // If it was found
            if (cardMessage) {

                // Edits it
                await cardMessage.edit(payload);

                // Replies to it with the mentions, if needed (as the edits do not notify)
                if (mention) await cardMessage.reply({ ...await getMentions(client.locale.lib.antiRaid.card.waveDuringLockdown) });

                // Returns that it was updated
                return true;
            };
        };

        // Gets the channel of the system
        const channelId = await client.functions.db.getConfig('moderation.antiRaid.channelId');

        // Looks for the channel
        const channel = channelId ? await client.functions.utils.fetch('channel', channelId) : null;

        // Aborts if it is not configured or could not be found
        if (!channel) return false;

        // Checks if the bot has the necessary permissions in the channel
        const missingPermissions = await client.functions.utils.missingPermissions(channel, channel.guild.members.me, ['SendMessages', 'EmbedLinks'], true);

        // If it does not have them
        if (missingPermissions) {

            // Warns about it
            logger.warn(`The message of an incident could not be sent to its channel (#${channel.name}). The bot must have the following permissions on the channel: ${missingPermissions}`);

            // Aborts
            return false;
        };

        // Sends the message, with the mentions if needed
        const cardMessage = await channel.send({ ...payload, ...(mention ? await getMentions() : {}) });

        // Stores it in the incident
        incident.card = { channelId: channel.id, messageId: cardMessage.id };

        // Saves the incident
        await incident.save();

        // Returns that it was sent
        return true;

    } catch (error) {

        // Shows the error through the console
        logger.error(error.stack);

        // Returns that it could not be sent
        return false;
    };
};
