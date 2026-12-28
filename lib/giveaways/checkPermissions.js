// Function to check if a member can create and manage the giveaways, which are only the owner of the guild, the bot managers and the members and roles configured in the console (whatever their permissions in the server)
export default async (member) => {

    // Returns that it can, if it is the owner of the guild or a bot manager
    if (await client.functions.utils.checkAuthorization(member, { guildOwner: true, botManagers: true })) return true;

    // Returns whether it is one of the configured members, or has one of the configured roles
    return await client.functions.utils.checkAuthorization(member, { bypassIds: await client.functions.db.getConfig('giveaways.managers') || [] });
};
