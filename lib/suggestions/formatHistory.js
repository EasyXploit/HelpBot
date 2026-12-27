// Function to generate the texts of the latest entries of the history of a suggestion (the actions of the staff on it), from the newest, which returns them in an array
export default async (suggestion, limit = 15) => {

    // Stores the translations of the history
    const locale = client.locale.handlers.buttons.suggestion.history;

    // Creates an array to store the texts of the entries
    const entries = [];

    // Generates the text of each of the latest entries, with its reason and its sanction, if it has them
    for (const entry of [...suggestion.history].reverse().slice(0, limit)) entries.push(`• ${await client.functions.utils.parseLocale(locale.entry, { action: locale.actions[entry.action], member: `<@${entry.memberId}>`, time: `<t:${Math.floor(entry.timestamp / 1000)}:R>` })}${entry.reason ? `\n  ↳ ${client.functions.utils.truncate(entry.reason, 200)}` : ''}${entry.sanction ? `\n  ↳ ${entry.sanction}` : ''}`);

    // Returns the texts
    return entries;
};
