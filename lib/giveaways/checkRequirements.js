// Imports the necessary libraries
import { KEPT_DAYS } from '../leveling/pruneActivity.js';    // Days of activity that are kept, which are counted when the days of a giveaway were not set

// Function to check if a member meets the requirements of a giveaway, which returns the texts of the ones that it does not meet (and how far it is from them), or an empty array if it meets all of them
export default async (member, requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.checkRequirements;

    // Function to fill a translation
    const parse = async (text, values) => await client.functions.utils.parseLocale(text, values);

    // Returns only that it can not take part, if it is in the blacklist of the giveaways (without saying why)
    if (await client.functions.giveaways.isBlacklisted(member)) return [locale.blacklisted];

    // Creates an array to store the requirements that are not met
    const missing = [];

    // Checks that it was not excluded from this giveaway
    if ((requirements.excludedUsers || []).includes(member.id)) missing.push(locale.excludedUser);

    // Checks that it is not timed out, as the members who are timed out can never take part
    if (member.communicationDisabledUntilTimestamp && member.communicationDisabledUntilTimestamp > Date.now()) missing.push(await parse(locale.timedOut, { time: `<t:${Math.ceil(member.communicationDisabledUntilTimestamp / 1000)}:R>` }));

    // Stores the time that the member has been in the server
    const memberAge = member.joinedTimestamp ? Date.now() - member.joinedTimestamp : 0;

    // Checks the minimum time in the server
    if (requirements.memberAge > 0 && memberAge < requirements.memberAge) missing.push(await parse(locale.memberAge, { time: client.functions.utils.formatDuration(requirements.memberAge - memberAge) }));

    // Stores the age of the account
    const accountAge = Date.now() - member.user.createdTimestamp;

    // Checks the minimum age of the account
    if (requirements.accountAge > 0 && accountAge < requirements.accountAge) missing.push(await parse(locale.accountAge, { time: client.functions.utils.formatDuration(requirements.accountAge - accountAge) }));

    // Stores which requirements can be used, so the ones that depend on a disabled part of the engagement module are ignored
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Stores the minimum messages, voice time and level that apply (0 for the ones that can not be used)
    const [messages, voiceTime, level] = [available.messages ? requirements.messages : 0, available.voiceTime ? requirements.voiceTime : 0, available.level ? requirements.level : 0];

    // Stores the days without warnings that apply (0 if the moderation module is disabled)
    const warnDays = available.warns ? requirements.warnDays || 0 : 0;

    // Stores the profile of the member, if the level or the days without warnings are required
    const profile = level > 0 || warnDays > 0 ? await client.functions.db.getData('profile', member.id) : null;

    // Stores the statistics of the member
    const stats = profile && profile.stats ? profile.stats : {};

    // Stores the days in which the activity is counted (all the kept ones, if they were not set)
    const activityDays = requirements.activityDays || KEPT_DAYS;

    // Stores the activity of the member in those days (messages and time in voice channels, only where it can earn experience), if any is required
    const activity = messages > 0 || voiceTime > 0 ? await client.functions.leveling.getRecentActivity(member.id, activityDays) : { messages: 0, voiceTime: 0 };

    // Checks the minimum messages and time in voice channels (each one only if it is required), without saying how far the member is from them, so it does not send messages or stay in voice channels only to reach them
    if ((messages > 0 && activity.messages < messages) || (voiceTime > 0 && activity.voiceTime < voiceTime)) missing.push(await parse(locale.recentActivity, { days: activityDays }));

    // Checks the minimum level
    if (level > 0 && (stats.level || 0) < level) missing.push(await parse(level - (stats.level || 0) === 1 ? locale.levelOne : locale.level, { count: level - (stats.level || 0) }));

    // Stores when the member received its last warning (0 if it has none, or they are not required)
    const lastWarnTimestamp = warnDays > 0 && profile && profile.moderationLog ? Math.max(0, ...profile.moderationLog.warnsHistory.map(warn => warn.timestamp || 0)) : 0;

    // Checks that it has not received any warning in the required days, saying when it will be able to take part
    if (lastWarnTimestamp > 0 && lastWarnTimestamp + warnDays * 86400000 > Date.now()) missing.push(await parse(locale.recentWarn, { time: `<t:${Math.ceil((lastWarnTimestamp + warnDays * 86400000) / 1000)}:R>` }));

    // Checks that it has one of the required roles, if there are any
    if (requirements.requiredRoles && requirements.requiredRoles.length > 0 && !requirements.requiredRoles.some(roleId => member.roles.cache.has(roleId))) missing.push(await parse(locale.requiredRoles, { roles: requirements.requiredRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Stores the excluded role that it has, if any
    const excludedRole = (requirements.excludedRoles || []).find(roleId => member.roles.cache.has(roleId));

    // Checks that it does not have any of the excluded roles
    if (excludedRole) missing.push(await parse(locale.excludedRoles, { role: `<@&${excludedRole}>` }));

    // Returns the requirements that are not met
    return missing;
};
