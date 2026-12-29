// Function to know whether a member is in the blacklist of the giveaways (by itself or by one of its roles), so it can not take part in any of them
export default async (member) => {

    // Stores the blacklist
    const blacklist = await client.functions.db.getConfig('giveaways.blacklist') || {};

    // Returns whether the member or any of its roles are in it
    return (blacklist.users || []).includes(member.id) || (blacklist.roles || []).some(roleId => member.roles.cache.has(roleId));
};
