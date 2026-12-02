// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';
import { getSharedLocale, clearConsole } from '../../shared/utils.js';

// Function to get the translations of the reasons menu
function getLocale() {
    return client.locale.lib.menus.configure.submenus.moderation.reasonsMenu;
};

// Function to get the amount of predefined reasons (used by the moderation menu)
export async function getReasonsCount() {
    return (await client.functions.db.getConfig('moderation.reasons.templates') || []).length;
};

// Submenu to configure the predefined reasons of the moderation commands
export default async function reasonsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current reasons
        const locale = getLocale();
        const templates = [...(await client.functions.db.getConfig('moderation.reasons.templates') || [])];

        // Shows the explanation header and the current reasons
        console.log(`📝 ${locale.headerMessage}.\n`);
        console.log(templates.length > 0 ? templates.map(template => `  • ${template}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Generates the choices (a reason can only be added if there are less than 24, the limit of the selectors of Discord leaving room for another reason, and removed if there is any)
        const choices = [];
        if (templates.length < 24) choices.push({ name: `➕ ${locale.choices.add}`, value: 'add' });
        if (templates.length > 0) choices.push({ name: `➖ ${locale.choices.remove}`, value: 'remove' });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return, returns to the moderation menu
            case 'return': {
                const moderationMenu = await import('../moderation.js');
                return await moderationMenu.default();
            };

            // If the user wants to add a reason (up to 100 characters, the limit of the selectors of Discord), adds it if it was not on the list
            case 'add': {
                const template = (await input({
                    message: `${locale.prompts.enterReason}:`,
                    validate: value => value.trim().length === 0 ? getSharedLocale().emptyValue : value.trim().length > 100 ? locale.prompts.tooLong : true
                })).trim();
                if (!templates.some(otherTemplate => otherTemplate.toLowerCase() === template.toLowerCase())) await client.functions.db.setConfig('moderation.reasons.templates', [...templates, template]);
                break;
            };

            // If the user wants to remove a reason
            case 'remove': {
                const index = await select({
                    message: `${locale.prompts.selectToRemove}:`,
                    choices: [...templates.map((template, index) => ({ name: template, value: index })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
                });
                if (index !== 'return') await client.functions.db.setConfig('moderation.reasons.templates', templates.filter((template, otherIndex) => otherIndex !== index));
                break;
            };
        };
    };
};
