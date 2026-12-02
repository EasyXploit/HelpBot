// Function to suggest the predefined reasons while the reason of a moderation command is being written, which returns "true" if the focused option was the reason
export default async (interaction, command) => {

    // Stores the translations of the command, and the focused option
    const commandLocale = client.locale.handlers.commands.chatCommands[command.fileName];
    const focused = interaction.options.getFocused(true);

    // Stores the name of the option of the reason, in the command or in its subcommands
    const options = commandLocale && commandLocale.appData && commandLocale.appData.options ? commandLocale.appData.options : {};
    const reasonNames = [options.reason, ...Object.values(options).map(option => option && option.options && option.options.reason)].filter(option => option).map(option => option.name);

    // Aborts if the focused option is not the reason
    if (!reasonNames.includes(focused.name)) return false;

    // Stores the predefined reasons that contain what has been written (up to 25, the limit of Discord)
    const written = focused.value.trim().toLowerCase();
    const templates = (await client.functions.db.getConfig('moderation.reasons.templates') || []).filter(template => template.toLowerCase().includes(written)).slice(0, 25);

    // Suggests them
    await interaction.respond(templates.map(template => ({ name: client.functions.utils.truncate(template, 100), value: template.slice(0, 100) })));
    return true;
};
