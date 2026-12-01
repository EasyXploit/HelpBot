// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';
import { getSharedLocale, clearConsole, getStatusText } from '../../shared/utils.js';

// Function to get the translations of the forbidden names menu
function getLocale() {
    return client.locale.lib.menus.configure.submenus.moderation.forbiddenNamesMenu;
};

// Function to get the amount of forbidden names (used by the moderation menu)
export async function getForbiddenNamesCount() {
    return (await client.functions.db.getConfig('moderation.newMemberForbiddenNames') || []).length;
};

// Submenu to configure the forbidden names of the members
export default async function forbiddenNamesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current settings
        const locale = getLocale();
        const moderationConfig = await client.functions.db.getConfig('moderation');
        const forbiddenNames = [...(moderationConfig.newMemberForbiddenNames || [])];

        // Shows the explanation header, a warning if the automatic moderation is disabled (as the check is part of it), and the current names
        console.log(`🚫 ${locale.headerMessage}.\n`);
        if (!moderationConfig.automodEnabled) console.log(`⚠️  ${locale.automodDisabledWarning}.\n`);
        console.log(forbiddenNames.length > 0 ? forbiddenNames.map(name => `  • ${name}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Generates the choices
        const choices = [
            { name: `👢 ${locale.choices.kickOnBadUsername}: ${getStatusText(moderationConfig.kickOnBadUsername)}`, value: 'kickOnBadUsername' },
            { name: `🤬 ${locale.choices.includeBannedWords}: ${getStatusText(moderationConfig.includeBannedWords)}`, value: 'includeBannedWords' },
            { name: `➕ ${locale.choices.addName}`, value: 'add' }
        ];
        if (forbiddenNames.length > 0) choices.push({ name: `➖ ${locale.choices.removeName}`, value: 'remove' });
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

            // If the user wants to enable or disable the kick of the members with a forbidden name, or the use of the banned words in it
            case 'kickOnBadUsername':
            case 'includeBannedWords':
                await client.functions.db.setConfig(`moderation.${action}`, !moderationConfig[action]);
                break;

            // If the user wants to add a name
            case 'add': {

                // Asks for the name (the names are compared in lowercase, so it is stored that way), and adds it if it was not already on the list
                const name = (await input({
                    message: `${locale.prompts.enterName}:`,
                    validate: value => value.trim().length > 0 ? true : getSharedLocale().emptyValue
                })).trim().toLowerCase();
                if (!forbiddenNames.includes(name)) await client.functions.db.setConfig('moderation.newMemberForbiddenNames', [...forbiddenNames, name]);
                break;
            };

            // If the user wants to remove a name
            case 'remove': {

                // Asks for the name to remove, and removes it if one was selected
                const name = await select({
                    message: `${locale.prompts.selectNameToRemove}:`,
                    choices: [...forbiddenNames.map(name => ({ name: name, value: name })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
                });
                if (name !== 'return') await client.functions.db.setConfig('moderation.newMemberForbiddenNames', forbiddenNames.filter(otherName => otherName !== name));
                break;
            };
        };
    };
};
