// Function to check what a member can do with the suggestions, which returns whether it can resolve them (approve, reject, mark as implemented and reopen) and whether it can moderate them (remove them as inappropriate)
// The owner of the guild and the bot managers can do both, and each one can also be done by its configured members and roles (or, if none is configured, by the members with the permission to manage messages)
export default async (member) => {

    // Returns that it can do both, if it is the owner of the guild or a bot manager
    if (await client.functions.utils.checkAuthorization(member, { guildOwner: true, botManagers: true })) return { canResolve: true, canModerate: true };

    // Function to check if the member is one of the members and roles of a setting, or has the permission to manage messages if the setting is empty
    const isAllowed = async allowedIds => allowedIds.length === 0 ? member.permissions.has(discord.PermissionFlagsBits.ManageMessages) : await client.functions.utils.checkAuthorization(member, { bypassIds: allowedIds });

    // Returns what the member can do
    return {
        canResolve: await isAllowed(await client.functions.db.getConfig('suggestions.managers') || []),
        canModerate: await isAllowed(await client.functions.db.getConfig('suggestions.moderators') || [])
    };
};
