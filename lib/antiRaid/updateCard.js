// Stores the incidents whose message will be updated after a moment
const pendingUpdates = new Set();

// Function to get the content that mentions the configured roles and members, or nothing if there are none
async function getMentions(text) {
    const mentions = await client.functions.db.getConfig('moderation.antiRaid.mentions') || [];
    if (mentions.length === 0) return text ? { content: text } : {};
    const roles = mentions.filter(id => client.baseGuild.roles.cache.has(id));
    const users = mentions.filter(id => !roles.includes(id));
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

        // Updates it after a few seconds, with the latest data
        pendingUpdates.add(incident.raidId);
        setTimeout(async () => {
            pendingUpdates.delete(incident.raidId);
            const latest = await client.functions.db.getData('raid', incident.raidId);
            if (latest) await client.functions.antiRaid.updateCard(latest).catch(error => logger.error(error.stack));
        }, 5000);
        return;
    };

    try {

        // Generates the message
        const payload = await client.functions.antiRaid.renderCard(incident);

        // If it already has a message, tries to edit it, and returns if it could
        if (incident.card && incident.card.messageId) {
            const cardChannel = await client.functions.utils.fetch('channel', incident.card.channelId);
            const cardMessage = cardChannel ? await client.functions.utils.fetch('message', incident.card.messageId, cardChannel) : null;
            if (cardMessage) {
                await cardMessage.edit(payload);
                if (mention) await cardMessage.reply({ ...await getMentions(client.locale.lib.antiRaid.card.waveDuringLockdown) });
                return true;
            };
        };

        // Looks for the channel of the system, and aborts if it is not configured or could not be found
        const channelId = await client.functions.db.getConfig('moderation.antiRaid.channelId');
        const channel = channelId ? await client.functions.utils.fetch('channel', channelId) : null;
        if (!channel) return false;

        // If the bot does not have the necessary permissions in the channel, warns about it and aborts
        const missingPermissions = await client.functions.utils.missingPermissions(channel, channel.guild.members.me, ['SendMessages', 'EmbedLinks'], true);
        if (missingPermissions) {
            logger.warn(`The message of an incident could not be sent to its channel (#${channel.name}). The bot must have the following permissions on the channel: ${missingPermissions}`);
            return false;
        };

        // Sends the message (with the mentions, if needed), and stores it in the incident
        const cardMessage = await channel.send({ ...payload, ...(mention ? await getMentions() : {}) });
        incident.card = { channelId: channel.id, messageId: cardMessage.id };
        await incident.save();
        return true;

    } catch (error) {

        // Shows the error through the console
        logger.error(error.stack);
        return false;
    };
};
