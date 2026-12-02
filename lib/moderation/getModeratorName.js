// Function to get the name of the moderator shown to a member in the private messages of the sanctions, which is a generic name if the privacy of the moderators is enabled (except for the bot itself)
export default async (moderator) => {

    // Returns the name of the moderator if it is the bot, or if the privacy of the moderators is disabled
    if (moderator.id === client.user.id || !await client.functions.db.getConfig('moderation.moderatorPrivacy')) return moderator.tag;

    // Returns the generic name
    return client.locale.lib.moderation.genericModerator;
};
