// Imports the necessary libraries
import { KEPT_DAYS } from '../leveling/pruneActivity.js';    // Days of activity that are kept, which is the longest period that can be counted

// Stores the days shown when they were not set
const DEFAULT_DAYS = 30;

// Function to generate the form of the minimum activity of a giveaway (messages sent and hours in voice channels, and the days in which they are counted), with the current values
// It only has the fields of the statistics that are counted (it is not offered if none of them is)
export default async (customId, requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.activityModal;

    // Function to generate a field with its label, its current value and its explanation
    const textField = (fieldId, label, value, maxLength, description) => new discord.LabelBuilder().setLabel(label).setDescription(description).setTextInputComponent(new discord.TextInputBuilder().setCustomId(fieldId).setStyle(discord.TextInputStyle.Short).setRequired(true).setMaxLength(maxLength).setValue(`${value}`));

    // Stores which requirements can be used
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Generates the form
    const modal = new discord.ModalBuilder().setTitle(locale.title).setCustomId(customId);

    // Adds the field of the messages, if they are counted
    if (available.messages) modal.addLabelComponents(textField('messages', locale.messages, requirements.messages, 7, locale.hint));

    // Adds the field of the voice time (in hours instead of milliseconds), if it is counted
    if (available.voiceTime) modal.addLabelComponents(textField('voiceTime', locale.voiceTime, Math.round(requirements.voiceTime / 3600000), 6, locale.hint));

    // Adds the field of the days
    modal.addLabelComponents(textField('days', locale.days, requirements.activityDays || DEFAULT_DAYS, 2, await client.functions.utils.parseLocale(locale.daysDescription, { maximum: KEPT_DAYS })));

    // Returns the form
    return modal;
};
