// Imports the necessary libraries
import { KEPT_DAYS } from '../leveling/pruneActivity.js';    // Days of activity that are kept, which is the longest period that can be counted

// Function to read the form of the minimum activity of a giveaway, which returns it (with the hours in milliseconds), or the error to show
export default async (modalInteraction) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.activityModal;

    // Stores which requirements can be used, as the form only has the fields of the statistics that are counted
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Stores the written values (0 for the fields that the form does not have)
    const values = [available.messages ? 'messages' : null, available.voiceTime ? 'voiceTime' : null, 'days'].map(field => field ? modalInteraction.fields.getTextInputValue(field).trim() || '0' : '0');

    // Returns an error if any of them is not a whole number
    if (values.some(value => !/^\d+$/.test(value))) return { error: client.locale.lib.giveaways.minimumsModal.invalidNumber };

    // Returns an error if the days are not between 1 and the ones that are kept
    if (parseInt(values[2]) < 1 || parseInt(values[2]) > KEPT_DAYS) return { error: await client.functions.utils.parseLocale(locale.invalidDays, { maximum: KEPT_DAYS }) };

    // Returns the minimum activity
    return { activity: { messages: parseInt(values[0]), voiceTime: parseInt(values[1]) * 3600000, activityDays: parseInt(values[2]) } };
};
