// Function to generate the form of the minimum requirements of a giveaway (days in the server, days of age of the account, messages, hours in voice channels and level), with the current values
export default async (customId, requirements) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.minimumsModal;

    // Function to generate a field with its label and its current value
    const textField = (fieldId, label, value, maxLength) => new discord.LabelBuilder().setLabel(label).setTextInputComponent(new discord.TextInputBuilder().setCustomId(fieldId).setStyle(discord.TextInputStyle.Short).setRequired(true).setMaxLength(maxLength).setPlaceholder(locale.hint).setValue(`${value}`));

    // Returns the form, with the days and the hours instead of milliseconds
    return new discord.ModalBuilder()
        .setTitle(locale.title)
        .setCustomId(customId)
        .addLabelComponents(
            textField('memberAge', locale.memberAge, Math.round(requirements.memberAge / 86400000), 5),
            textField('accountAge', locale.accountAge, Math.round(requirements.accountAge / 86400000), 5),
            textField('messages', locale.messages, requirements.messages, 7),
            textField('voiceTime', locale.voiceTime, Math.round(requirements.voiceTime / 3600000), 6),
            textField('level', locale.level, requirements.level, 4)
        );
};
