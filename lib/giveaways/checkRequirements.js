// Function to check if a member meets the requirements of a giveaway, which returns the texts of the ones that it does not meet (and how far it is from them), or an empty array if it meets all of them
export default async (member, requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.checkRequirements;

    // Function to fill a translation
    const parse = async (text, values) => await client.functions.utils.parseLocale(text, values);

    // Creates an array to store the requirements that are not met
    const missing = [];

    // Stores the time that the member has been in the server
    const memberAge = member.joinedTimestamp ? Date.now() - member.joinedTimestamp : 0;

    // Checks the minimum time in the server
    if (requirements.memberAge > 0 && memberAge < requirements.memberAge) missing.push(await parse(locale.memberAge, { time: client.functions.utils.formatDuration(requirements.memberAge - memberAge) }));

    // Stores the age of the account
    const accountAge = Date.now() - member.user.createdTimestamp;

    // Checks the minimum age of the account
    if (requirements.accountAge > 0 && accountAge < requirements.accountAge) missing.push(await parse(locale.accountAge, { time: client.functions.utils.formatDuration(requirements.accountAge - accountAge) }));

    // Stores the statistics of the member, if the interaction is required
    const stats = requirements.messages > 0 || requirements.voiceTime > 0 || requirements.level > 0 ? ((await client.functions.db.getData('profile', member.id)) || { stats: {} }).stats : {};

    // Checks the minimum activity (messages and time in voice channels), without saying how far the member is from it, so it does not send messages or stay in voice channels only to reach it
    if ((requirements.messages > 0 && (stats.messagesCount || 0) < requirements.messages) || (requirements.voiceTime > 0 && (stats.aproxVoiceTime || 0) < requirements.voiceTime)) missing.push(locale.activity);

    // Checks the minimum level
    if (requirements.level > 0 && (stats.level || 0) < requirements.level) missing.push(await parse(requirements.level - (stats.level || 0) === 1 ? locale.levelOne : locale.level, { count: requirements.level - (stats.level || 0) }));

    // Checks that it has one of the required roles, if there are any
    if (requirements.requiredRoles && requirements.requiredRoles.length > 0 && !requirements.requiredRoles.some(roleId => member.roles.cache.has(roleId))) missing.push(await parse(locale.requiredRoles, { roles: requirements.requiredRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Stores the excluded role that it has, if any
    const excludedRole = (requirements.excludedRoles || []).find(roleId => member.roles.cache.has(roleId));

    // Checks that it does not have any of the excluded roles
    if (excludedRole) missing.push(await parse(locale.excludedRoles, { role: `<@&${excludedRole}>` }));

    // Returns the requirements that are not met
    return missing;
};
