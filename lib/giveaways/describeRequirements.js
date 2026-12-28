// Function to generate the texts of the requirements of a giveaway, which returns them in an array (with the free participation, if it has none)
export default async (requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.requirements;

    // Function to fill a translation
    const parse = async (text, values) => await client.functions.utils.parseLocale(text, values);

    // Creates an array to store the texts
    const texts = [];

    // Adds the minimum time in the server, if there is one
    if (requirements.memberAge > 0) texts.push(await parse(locale.memberAge, { time: client.functions.utils.formatDuration(requirements.memberAge) }));

    // Adds the minimum age of the account, if there is one
    if (requirements.accountAge > 0) texts.push(await parse(locale.accountAge, { time: client.functions.utils.formatDuration(requirements.accountAge) }));

    // Adds the minimum activity, without its amounts, if there is a minimum of messages or of time in voice channels (so the members do not send messages or stay in voice channels only to reach them)
    if (requirements.messages > 0 || requirements.voiceTime > 0) texts.push(locale.activity);

    // Adds the minimum level, if there is one
    if (requirements.level > 0) texts.push(await parse(locale.level, { level: requirements.level }));

    // Adds the required roles, if there are any
    if (requirements.requiredRoles && requirements.requiredRoles.length > 0) texts.push(await parse(locale.requiredRoles, { roles: requirements.requiredRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Adds the excluded roles, if there are any
    if (requirements.excludedRoles && requirements.excludedRoles.length > 0) texts.push(await parse(locale.excludedRoles, { roles: requirements.excludedRoles.map(roleId => `<@&${roleId}>`).join(', ') }));

    // Returns the texts, or the free participation if there are none
    return texts.length > 0 ? texts : [locale.none];
};
