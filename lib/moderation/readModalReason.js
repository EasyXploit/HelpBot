// Function to get the reason chosen or written in the form of the reason of a sanction, capitalized (or null if none was given)
// The predefined reasons are the ones of the moderation, unless the path of other ones in the configuration is provided
export default async (modalInteraction, templatesPath = 'moderation.reasons.templates') => {

    // Stores the chosen predefined reason, if the form had the selector
    let choice = null;
    try { choice = modalInteraction.fields.getStringSelectValues('reasonTemplate')[0] || null; } catch (error) {};

    // If a predefined reason was chosen, returns it (if it still exists)
    if (choice && choice.startsWith('template:')) {

        // Gets the predefined reasons
        const templates = await client.functions.db.getConfig(templatesPath) || [];

        // Looks for the chosen one
        const template = templates[parseInt(choice.split(':')[1])];

        // Returns it, if it was found
        if (template) return template;
    };

    // Stores the written reason, if the form had the field
    let written = '';
    try { written = modalInteraction.fields.getTextInputValue('reason').trim(); } catch (error) {};

    // Returns it capitalized, or null if it is empty
    return written.length > 0 ? `${written.charAt(0).toUpperCase()}${written.slice(1)}` : null;
};
