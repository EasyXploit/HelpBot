// Function to read the form of the minimum requirements of a giveaway, which returns them (with the days in milliseconds), or the error to show
export default async (modalInteraction) => {

    // Stores whether the form has the field of the level, as it is only shown if the experience system is enabled
    const hasLevel = (await client.functions.giveaways.getAvailableRequirements()).level;

    // Stores the written values (0 for the level, if the form does not have it)
    const values = ['memberAge', 'accountAge', hasLevel ? 'level' : null].map(field => field ? modalInteraction.fields.getTextInputValue(field).trim() || '0' : '0');

    // Returns an error if any of them is not a whole number
    if (values.some(value => !/^\d+$/.test(value))) return { error: client.locale.lib.giveaways.minimumsModal.invalidNumber };

    // Returns the minimums
    return { minimums: { memberAge: parseInt(values[0]) * 86400000, accountAge: parseInt(values[1]) * 86400000, level: parseInt(values[2]) } };
};
