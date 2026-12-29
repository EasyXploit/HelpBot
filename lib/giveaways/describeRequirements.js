// Imports the necessary libraries
import { KEPT_DAYS } from '../leveling/pruneActivity.js';    // Days of activity that are kept, which are counted when the days of a giveaway were not set

// Function to generate the texts of the requirements of a giveaway, which returns them in an array (with the free participation, if it has none)
export default async (requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.requirements;

    // Function to fill a translation
    const parse = async (text, values) => await client.functions.utils.parseLocale(text, values);

    // Stores which requirements can be used, so the ones that depend on a disabled part of the engagement module are ignored
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Stores the minimum messages, voice time and level that apply (0 for the ones that can not be used)
    const [messages, voiceTime, level] = [available.messages ? requirements.messages : 0, available.voiceTime ? requirements.voiceTime : 0, available.level ? requirements.level : 0];

    // Creates an array to store the texts
    const texts = [];

    // Adds the minimum time in the server, if there is one
    if (requirements.memberAge > 0) texts.push(await parse(locale.memberAge, { time: client.functions.utils.formatDuration(requirements.memberAge) }));

    // Adds the minimum age of the account, if there is one
    if (requirements.accountAge > 0) texts.push(await parse(locale.accountAge, { time: client.functions.utils.formatDuration(requirements.accountAge) }));

    // Adds the minimum activity, without its amounts, if there is a minimum of messages or of time in voice channels (so the members do not send messages or stay in voice channels only to reach them)
    // It is shown with the days in which it is counted (all the kept ones, if they were not set)
    if (messages > 0 || voiceTime > 0) texts.push(await parse(locale.recentActivity, { days: requirements.activityDays || KEPT_DAYS }));

    // Adds the minimum level, if there is one
    if (level > 0) texts.push(await parse(locale.level, { level: level }));

    // Stores the days without warnings that apply (0 if the moderation module is disabled)
    const warnDays = available.warns ? requirements.warnDays || 0 : 0;

    // Adds the days without warnings, if they are required
    if (warnDays > 0) texts.push(await parse(warnDays === 1 ? locale.warnDaysOne : locale.warnDays, { days: warnDays }));

    // Adds the required roles, if there are any
    if (requirements.requiredRoles && requirements.requiredRoles.length > 0) texts.push(await parse(locale.requiredRoles, { roles: requirements.requiredRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Adds the excluded roles, if there are any (the excluded members are not shown, so they are not exposed)
    if (requirements.excludedRoles && requirements.excludedRoles.length > 0) texts.push(await parse(locale.excludedRoles, { roles: requirements.excludedRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Returns the texts, or the free participation if there are none
    return texts.length > 0 ? texts : [locale.none];
};
