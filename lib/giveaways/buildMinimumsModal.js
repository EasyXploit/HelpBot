// Function to generate the form of the minimum requirements of a giveaway (days in the server, days of age of the account, level if the experience system is enabled, and days without warnings if the moderation module is enabled), with the current values
export default async (customId, requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.minimumsModal;

    // Function to generate a field with its label and its current value
    const textField = (fieldId, label, value, maxLength) => new discord.LabelBuilder().setLabel(label).setTextInputComponent(new discord.TextInputBuilder().setCustomId(fieldId).setStyle(discord.TextInputStyle.Short).setRequired(true).setMaxLength(maxLength).setPlaceholder(locale.hint).setValue(`${value}`));

    // Generates the form, with the days instead of milliseconds
    const modal = new discord.ModalBuilder()
        .setTitle(locale.title)
        .setCustomId(customId)
        .addLabelComponents(
            textField('memberAge', locale.memberAge, Math.round(requirements.memberAge / 86400000), 5),
            textField('accountAge', locale.accountAge, Math.round(requirements.accountAge / 86400000), 5)
        );

    // Stores which requirements can be used
    const available = await client.functions.giveaways.getAvailableRequirements();

    // Adds the field of the level, if the experience system is enabled
    if (available.level) modal.addLabelComponents(textField('level', locale.level, requirements.level, 4));

    // Adds the field of the days without warnings, if the moderation module is enabled
    if (available.warns) modal.addLabelComponents(textField('warnDays', locale.warnDays, requirements.warnDays || 0, 3));

    // Returns the form
    return modal;
};
