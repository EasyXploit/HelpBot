// Function to read the form of the minimum requirements of a giveaway, which returns them (with the days in milliseconds), or the error to show
export default async (modalInteraction) => {

    // Stores which fields the form has, as the level is only shown if the experience system is enabled, and the days without warnings if the moderation module is enabled
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Stores the written values (0 for the fields that the form does not have)
    const values = ['memberAge', 'accountAge', available.level ? 'level' : null, available.warns ? 'warnDays' : null].map(field => field ? modalInteraction.fields.getTextInputValue(field).trim() || '0' : '0');

    // Returns an error if any of them is not a whole number
    if (values.some(value => !/^\d+$/.test(value))) return { error: client.locale.lib.giveaways.minimumsModal.invalidNumber };

    // Returns an error if the days without warnings are more than a year
    if (parseInt(values[3]) > 365) return { error: client.locale.lib.giveaways.minimumsModal.invalidWarnDays };

    // Returns the minimums (keeping the days without warnings, if the form does not have them)
    return { minimums: { memberAge: parseInt(values[0]) * 86400000, accountAge: parseInt(values[1]) * 86400000, level: parseInt(values[2]), ...(available.warns ? { warnDays: parseInt(values[3]) } : {}) } };
};
