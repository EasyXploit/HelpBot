// Function to generate the form to ask for the reason of a sanction, with a selector of the predefined reasons and a field to write another reason
// The field is required only if there are no predefined reasons, as the selector is not shown in that case, and nothing is required if the reason is optional
// The predefined reasons are the ones of the moderation, unless the path of other ones in the configuration is provided
export default async ({ customId, title, fieldLabel, fieldPlaceholder, defaultText = null, templatesPath = 'moderation.reasons.templates', optional = false }) => {

    // Stores the translations
    const locale = client.locale.lib.moderation.reasons.modal;

    // Stores the predefined reasons (up to 24, leaving room for the other reason)
    const templates = (await client.functions.db.getConfig(templatesPath) || []).slice(0, 24);

    // Generates the form
    const modal = new discord.ModalBuilder().setTitle(title).setCustomId(customId);

    // If there are predefined reasons, adds the selector, with the other reason (selected by default if there is a text by default)
    if (templates.length > 0) {

        // Generates an option for each reason
        const options = templates.map((template, index) => ({ label: client.functions.utils.truncate(template, 100), value: `template:${index}` }));

        // Adds the option of the other reason
        options.push({ label: locale.otherReason, value: 'other', default: !!defaultText });

        // Adds the select menu of the reasons
        modal.addLabelComponents(new discord.LabelBuilder()
            .setLabel(locale.templateLabel)
            .setStringSelectMenuComponent(new discord.StringSelectMenuBuilder()
                .setCustomId('reasonTemplate')
                .setPlaceholder(locale.templatePlaceholder)
                .setRequired(!optional)
                .addOptions(options)));
    };

    // Generates the field of the other reason
    const field = new discord.TextInputBuilder()
        .setCustomId('reason')
        .setPlaceholder(templates.length > 0 ? locale.otherReasonPlaceholder : fieldPlaceholder)
        .setStyle(discord.TextInputStyle.Paragraph)
        .setMaxLength(500)
        .setRequired(!optional && templates.length === 0);

    // Fills it with the text by default, if there is any
    if (defaultText) field.setValue(client.functions.utils.truncate(defaultText, 500));

    // Adds the field to the form
    modal.addLabelComponents(new discord.LabelBuilder()
        .setLabel(templates.length > 0 ? locale.otherReason : fieldLabel)
        .setTextInputComponent(field));

    // Returns the form
    return modal;
};
