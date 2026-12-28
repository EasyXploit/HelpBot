// Stores the maximum amount of units between the repetitions, and the maximum days during which the winners can not win again
const MAX_EVERY = 12, MAX_COOLDOWN_DAYS = 365;

// Function to read the form of the repetition of a giveaway, checking that its values are valid and that the giveaway does not last longer than the time between its repetitions
// Returns the repetition (or nothing, if it is not repeated), or the error to show
export default async (modalInteraction, { duration, minimumRepetitions = 2 }) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.repeatModal;

    // Stores the chosen unit
    const unit = modalInteraction.fields.getStringSelectValues('unit')[0] || 'none';

    // Returns that it is not repeated, if so
    if (unit === 'none') return { recurrence: null };

    // Stores the written amounts of units and of days
    const [everyText, cooldownText] = ['every', 'cooldown'].map(field => modalInteraction.fields.getTextInputValue(field).trim() || '0');

    // Returns an error if the amount of units is not valid
    if (!/^\d+$/.test(everyText) || parseInt(everyText) < 1 || parseInt(everyText) > MAX_EVERY) return { error: await client.functions.utils.parseLocale(locale.invalidEvery, { maximum: MAX_EVERY }) };

    // Returns an error if the days during which the winners can not win again are not valid
    if (!/^\d+$/.test(cooldownText) || parseInt(cooldownText) > MAX_COOLDOWN_DAYS) return { error: await client.functions.utils.parseLocale(locale.invalidCooldown, { maximum: MAX_COOLDOWN_DAYS }) };

    // Returns an error if the giveaway lasts longer than the time between its repetitions
    if (duration > await client.functions.utils.dateTime.addInterval(Date.now(), unit, parseInt(everyText)) - Date.now()) return { error: locale.durationTooLong };

    // Stores the written end of the repetitions
    const endText = modalInteraction.fields.getTextInputValue('end').trim();

    // Stores whether the end was written as an amount of repetitions
    const isAmount = /^\d+$/.test(endText);

    // Stores the end as an amount of repetitions, if it was written as a number
    const repetitionsLimit = isAmount ? parseInt(endText) : 0;

    // Stores the end as a date, if it was written as one
    const untilTimestamp = endText && !isAmount ? await client.functions.utils.dateTime.parse(endText) : 0;

    // Returns an error if the end is not valid (an amount of at least the minimum of repetitions, or a date that has not passed)
    if (endText && ((isAmount && repetitionsLimit < minimumRepetitions) || (!isAmount && (!untilTimestamp || untilTimestamp <= Date.now())))) return { error: await client.functions.utils.parseLocale(locale.invalidEnd, { minimum: minimumRepetitions }) };

    // Returns the repetition
    return { recurrence: { unit: unit, every: parseInt(everyText), repetitionsLimit: repetitionsLimit, untilTimestamp: untilTimestamp || 0, winnerCooldown: parseInt(cooldownText) * 86400000, deletePrevious: modalInteraction.fields.getCheckbox('deletePrevious') } };
};
