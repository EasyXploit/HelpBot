// Function to generate the form of the repetition of a giveaway (how often it is repeated, until when, the wait of its winners to win again and whether the previous repetition is deleted), with the current values
// The option to not repeat it is only shown when it is being prepared, as the recurring giveaways are stopped from their panel
export default async (customId, current, { allowNone = true } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.repeatModal;

    // Stores the units that can be chosen
    const units = allowNone ? ['none', 'day', 'week', 'month'] : ['day', 'week', 'month'];

    // Stores the current end of the repetitions as text (the amount of repetitions or the date)
    const currentEnd = current.repetitionsLimit > 0 ? `${current.repetitionsLimit}` : current.untilTimestamp > 0 ? await client.functions.utils.dateTime.format(current.untilTimestamp) : null;

    // Function to generate a text field with its label, its current value and its explanation
    const textField = (fieldId, label, value, description, { required = true, maxLength = 3 } = {}) => {

        // Generates the field
        const field = new discord.TextInputBuilder().setCustomId(fieldId).setStyle(discord.TextInputStyle.Short).setRequired(required).setMaxLength(maxLength);

        // Adds its current value, if it has one
        if (value !== null && value !== undefined) field.setValue(`${value}`);

        // Returns the field with its label and its explanation
        return new discord.LabelBuilder().setLabel(label).setDescription(description).setTextInputComponent(field);
    };

    // Returns the form
    return new discord.ModalBuilder()
        .setTitle(locale.title)
        .setCustomId(customId)
        .addLabelComponents(
            new discord.LabelBuilder().setLabel(locale.unit).setStringSelectMenuComponent(new discord.StringSelectMenuBuilder().setCustomId('unit').addOptions(units.map(unit => ({ label: locale.units[unit], value: unit, default: unit === current.unit })))),
            textField('every', locale.every, current.every, locale.everyDescription, { maxLength: 2 }),
            textField('end', locale.end, currentEnd, client.functions.utils.truncate(await client.functions.utils.parseLocale(locale.endDescription, { timeZone: await client.functions.utils.dateTime.getTimeZone() }), 100), { required: false, maxLength: 20 }),
            textField('cooldown', locale.cooldown, Math.round(current.winnerCooldown / 86400000), locale.cooldownDescription),
            new discord.LabelBuilder().setLabel(locale.deletePrevious).setDescription(locale.deletePreviousDescription).setCheckboxComponent(new discord.CheckboxBuilder().setCustomId('deletePrevious').setDefault(!!current.deletePrevious))
        );
};
