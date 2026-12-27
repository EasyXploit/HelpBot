// Function to check if a member can manage the suggestions, which are the owner of the guild, the bot managers and the configured members and roles (or, if none is configured, the members with the permission to manage messages)
export default async (member) => {

    // Returns that it can, if it is the owner of the guild or a bot manager
    if (await client.functions.utils.checkAuthorization(member, { guildOwner: true, botManagers: true })) return true;

    // Stores the members and roles that can manage the suggestions
    const managers = await client.functions.db.getConfig('suggestions.managers') || [];

    // Returns whether it has the permission to manage messages, if none is configured
    if (managers.length === 0) return member.permissions.has(discord.PermissionFlagsBits.ManageMessages);

    // Returns whether it is one of them, or has one of their roles
    return await client.functions.utils.checkAuthorization(member, { bypassIds: managers });
};
