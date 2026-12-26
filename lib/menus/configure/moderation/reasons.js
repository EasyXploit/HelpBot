// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';                        // Prompts of the console
import { getSharedLocale, clearConsole } from '../../shared/utils.js';    // Shared functions of the menus

// Function to get the translations of the reasons menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.reasonsMenu;
};

// Function to get the amount of predefined reasons (used by the moderation menu)
export async function getReasonsCount() {

    // Returns the amount of reasons
    return (await client.functions.db.getConfig('moderation.reasons.templates') || []).length;
};

// Submenu to configure the predefined reasons of the moderation commands
export default async function reasonsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current reasons
        const templates = [...(await client.functions.db.getConfig('moderation.reasons.templates') || [])];

        // Shows the explanation header
        console.log(`📝 ${locale.headerMessage}.\n`);

        // Shows the current reasons, or that there are none
        console.log(templates.length > 0 ? templates.map(template => `  • ${template}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Declares the choices
        const choices = [];

        // Adds the choice to add a reason, if there are less than 24 (the limit of the selectors of Discord, leaving room for another reason)
        if (templates.length < 24) choices.push({ name: `➕ ${locale.choices.add}`, value: 'add' });

        // Adds the choice to remove a reason, if there is any
        if (templates.length > 0) choices.push({ name: `➖ ${locale.choices.remove}`, value: 'remove' });

        // Adds the choice to return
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

                // Imports the moderation menu
                const moderationMenu = await import('../moderation.js');

                // Returns to the moderation menu
                return await moderationMenu.default();
            };

            // If the user wants to add a reason (up to 100 characters, the limit of the selectors of Discord), adds it if it was not on the list
            case 'add': {

                // Asks for the reason
                const template = (await input({
                    message: `${locale.prompts.enterReason}:`,
                    validate: value => value.trim().length === 0 ? getSharedLocale().emptyValue : value.trim().length > 100 ? locale.prompts.tooLong : true
                })).trim();

                // Adds it, if there is not another one with the same text
                if (!templates.some(otherTemplate => otherTemplate.toLowerCase() === template.toLowerCase())) await client.functions.db.setConfig('moderation.reasons.templates', [...templates, template]);

                // Exits the switch
                break;
            };

            // If the user wants to remove a reason
            case 'remove': {

                // Asks for the reason to remove
                const index = await select({
                    message: `${locale.prompts.selectToRemove}:`,
                    choices: [...templates.map((template, index) => ({ name: template, value: index })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
                });

                // Removes it, if one was selected
                if (index !== 'return') await client.functions.db.setConfig('moderation.reasons.templates', templates.filter((template, otherIndex) => otherIndex !== index));

                // Exits the switch
                break;
            };
        };
    };
};
