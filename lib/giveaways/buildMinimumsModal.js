// Function to generate the form of the minimum requirements of a giveaway (days in the server, days of age of the account and level, if the experience system is enabled), with the current values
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

    // Adds the field of the level, if the experience system is enabled
    if ((await client.functions.giveaways.getAvailableRequirements()).level) modal.addLabelComponents(textField('level', locale.level, requirements.level, 4));

    // Returns the form
    return modal;
};
