// Function to read the form of the minimum requirements of a giveaway, which returns them (with the days and the hours in milliseconds), or the error to show
export default async (modalInteraction) => {

    // Stores the written values
    const values = ['memberAge', 'accountAge', 'messages', 'voiceTime', 'level'].map(field => modalInteraction.fields.getTextInputValue(field).trim() || '0');

    // Returns an error if any of them is not a whole number
    if (values.some(value => !/^\d+$/.test(value))) return { error: client.locale.lib.giveaways.minimumsModal.invalidNumber };

    // Returns the minimums
    return { minimums: { memberAge: parseInt(values[0]) * 86400000, accountAge: parseInt(values[1]) * 86400000, messages: parseInt(values[2]), voiceTime: parseInt(values[3]) * 3600000, level: parseInt(values[4]) } };
};
