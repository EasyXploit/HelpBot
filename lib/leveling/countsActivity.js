// Function to know whether the activity of a member in a channel counts for the requirements of the giveaways, which only count the activity in the places where it can earn experience
// It does not count if the member has a role that does not earn experience, or if the channel (or its category) does not generate it
export default async (member, channel) => {

    // Returns that it does not count, if the member can not earn experience
    if (await client.functions.utils.checkAuthorization(member, { bypassIds: await client.functions.db.getConfig('leveling.wontEarnXP') })) return false;

    // Returns whether the channel (or its category) can generate experience
    return !client.functions.utils.isChannelListed(await client.functions.db.getConfig('leveling.nonXPChannels'), channel);
};
