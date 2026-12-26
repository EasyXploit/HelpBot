// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                          // Prompts of the console
import { getSharedLocale, clearConsole, askNumber } from '../../shared/utils.js';    // Shared functions of the menus

// Function to get the translations of the new members menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.newMembersMenu;
};

// Submenu to configure the ban of the new members who send invites by private message
export default async function newMembersMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the settings of the moderation
        const moderationConfig = await client.functions.db.getConfig('moderation');

        // Shows the explanation header
        console.log(`🆕 ${locale.headerMessage}.\n`);

        // Shows a warning if the automatic moderation is disabled, as the ban is part of it
        if (!moderationConfig.automodEnabled) console.log(`⚠️  ${locale.automodDisabledWarning}.\n`);

        // Stores the text of the time during which a member is considered new (0 disables the ban)
        const newMemberTimeText = moderationConfig.newMemberTimeDelimiter > 0 ? client.functions.utils.formatDuration(moderationConfig.newMemberTimeDelimiter) : client.locale.status.disabled;

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: `⏱️  ${locale.choices.newMemberTime}: ${newMemberTimeText}`, value: 'newMemberTime' },
                { name: `🔨 ${locale.choices.banDuration}: ${client.functions.utils.formatDuration(moderationConfig.newInfractorBanDuration)}`, value: 'banDuration' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen setting
        switch (setting) {

            // If the user wants to return, returns to the moderation menu
            case 'return': {

                // Imports the moderation menu
                const moderationMenu = await import('../moderation.js');

                // Returns to the moderation menu
                return await moderationMenu.default();
            };

            // If the user wants to change the time during which a member is considered new (in minutes, 0 to disable the ban)
            case 'newMemberTime':

                // Asks for the time and stores it
                await client.functions.db.setConfig('moderation.newMemberTimeDelimiter', await askNumber(locale.prompts.enterNewMemberTime, Math.round(moderationConfig.newMemberTimeDelimiter / 60000), 0) * 60000);

                // Exits the switch
                break;

            // If the user wants to change the duration of the ban (in minutes, as 0 would make it permanent)
            case 'banDuration':

                // Asks for the duration of the ban and stores it
                await client.functions.db.setConfig('moderation.newInfractorBanDuration', await askNumber(locale.prompts.enterBanDuration, Math.round(moderationConfig.newInfractorBanDuration / 60000), 1) * 60000);

                // Exits the switch
                break;
        };
    };
};
