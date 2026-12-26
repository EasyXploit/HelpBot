// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, getStatusText, askNumber } from '../../shared/utils.js';    // Shared functions of the menus

// Function to get the translations of the forbidden names menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.forbiddenNamesMenu;
};

// Function to get the amount of forbidden names (used by the moderation menu)
export async function getForbiddenNamesCount() {

    // Returns the amount of forbidden names
    return (await client.functions.db.getConfig('moderation.newMemberForbiddenNames') || []).length;
};

// Submenu to configure the forbidden names of the members
export default async function forbiddenNamesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the settings of the moderation
        const moderationConfig = await client.functions.db.getConfig('moderation');

        // Stores the forbidden names
        const forbiddenNames = [...(moderationConfig.newMemberForbiddenNames || [])];

        // Shows the explanation header
        console.log(`🚫 ${locale.headerMessage}.\n`);

        // Shows a warning if the automatic moderation is disabled, as the check is part of it
        if (!moderationConfig.automodEnabled) console.log(`⚠️  ${locale.automodDisabledWarning}.\n`);

        // Shows the current names, or that there are none
        console.log(forbiddenNames.length > 0 ? forbiddenNames.map(name => `  • ${name}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Generates the choices of the check, the scope and the action
        const choices = [
            { name: `🔍 ${locale.choices.kickOnBadUsername}: ${getStatusText(moderationConfig.kickOnBadUsername)}`, value: 'kickOnBadUsername' },
            { name: `🏷️  ${locale.choices.scope}: ${locale.scopes[moderationConfig.badUsernameScope]}`, value: 'scope' },
            { name: `👢 ${locale.choices.action}: ${locale.actions[moderationConfig.badUsernameAction]}`, value: 'action' }
        ];

        // Adds the time to change the name, if the members are warned
        if (moderationConfig.badUsernameAction === 'warn') choices.push({ name: `⏳ ${locale.choices.warningTime}: ${client.functions.utils.formatDuration(moderationConfig.badUsernameWarningTime)}`, value: 'warningTime' });

        // Adds the choices of the nicknames, of the banned words and to add a name
        choices.push(
            { name: `✂️  ${locale.choices.resetBadNicknames}: ${getStatusText(moderationConfig.resetBadNicknames)}`, value: 'resetBadNicknames' },
            { name: `🤬 ${locale.choices.includeBannedWords}: ${getStatusText(moderationConfig.includeBannedWords)}`, value: 'includeBannedWords' },
            { name: `➕ ${locale.choices.addName}`, value: 'add' }
        );

        // Adds the choice to remove a name, if there is any
        if (forbiddenNames.length > 0) choices.push({ name: `➖ ${locale.choices.removeName}`, value: 'remove' });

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

            // If the user wants to enable or disable the check of the names (deleting the pending warnings when disabling it, so they do not expire while it is disabled)
            case 'kickOnBadUsername':

                // Deletes the warnings of the names, if the check is being disabled
                if (moderationConfig.kickOnBadUsername) await client.functions.db.delData('nameWarning');

                // Switches the check
                await client.functions.db.setConfig('moderation.kickOnBadUsername', !moderationConfig.kickOnBadUsername);

                // Exits the switch
                break;

            // If the user wants to enable or disable the removal of the forbidden nicknames, or the use of the banned words in the names
            case 'resetBadNicknames':
            case 'includeBannedWords':

                // Switches the chosen setting
                await client.functions.db.setConfig(`moderation.${action}`, !moderationConfig[action]);

                // Exits the switch
                break;

            // If the user wants to change the names that are checked
            case 'scope': {

                // Asks for the scope
                const scope = await select({
                    message: `${locale.prompts.selectScope}:`,
                    default: moderationConfig.badUsernameScope,
                    choices: ['nickname', 'all'].map(scope => ({ name: locale.scopes[scope], value: scope }))
                });

                // Stores the scope
                await client.functions.db.setConfig('moderation.badUsernameScope', scope);

                // Exits the switch
                break;
            };

            // If the user wants to change what happens to the members with a forbidden name (deleting the pending warnings if they are no longer warned)
            case 'action': {

                // Asks for the action
                const newAction = await select({
                    message: `${locale.prompts.selectAction}:`,
                    default: moderationConfig.badUsernameAction,
                    choices: ['kick', 'warn'].map(action => ({ name: locale.actions[action], value: action }))
                });

                // Deletes the warnings of the names, if the action changes from warning to kicking
                if (newAction === 'kick' && moderationConfig.badUsernameAction === 'warn') await client.functions.db.delData('nameWarning');

                // Stores the action
                await client.functions.db.setConfig('moderation.badUsernameAction', newAction);

                // Exits the switch
                break;
            };

            // If the user wants to change the time that the members have to change their name (in minutes, up to 7 days)
            case 'warningTime':

                // Asks for the time and stores it
                await client.functions.db.setConfig('moderation.badUsernameWarningTime', await askNumber(locale.prompts.enterWarningTime, Math.round(moderationConfig.badUsernameWarningTime / 60000), 5, 10080) * 60000);

                // Exits the switch
                break;

            // If the user wants to add a name
            case 'add': {

                // Asks for the name (the names are compared in lowercase, so it is stored that way)
                const name = (await input({
                    message: `${locale.prompts.enterName}:`,
                    validate: value => value.trim().length > 0 ? true : getSharedLocale().emptyValue
                })).trim().toLowerCase();

                // Adds it, if it was not already on the list
                if (!forbiddenNames.includes(name)) await client.functions.db.setConfig('moderation.newMemberForbiddenNames', [...forbiddenNames, name]);

                // Exits the switch
                break;
            };

            // If the user wants to remove a name
            case 'remove': {

                // Asks for the name to remove
                const name = await select({
                    message: `${locale.prompts.selectNameToRemove}:`,
                    choices: [...forbiddenNames.map(name => ({ name: name, value: name })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
                });

                // Removes it, if one was selected
                if (name !== 'return') await client.functions.db.setConfig('moderation.newMemberForbiddenNames', forbiddenNames.filter(otherName => otherName !== name));

                // Exits the switch
                break;
            };
        };
    };
};
