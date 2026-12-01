// Imports the necessary libraries
import { select } from '@inquirer/prompts';
import { getSharedLocale, clearConsole, askNumber } from '../../shared/utils.js';

// Function to get the translations of the new members menu
function getLocale() {
    return client.locale.lib.menus.configure.submenus.moderation.newMembersMenu;
};

// Submenu to configure the ban of the new members who send invites by private message
export default async function newMembersMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current settings
        const locale = getLocale();
        const moderationConfig = await client.functions.db.getConfig('moderation');

        // Shows the explanation header, and a warning if the automatic moderation is disabled (as the ban is part of it)
        console.log(`🆕 ${locale.headerMessage}.\n`);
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
                const moderationMenu = await import('../moderation.js');
                return await moderationMenu.default();
            };

            // If the user wants to change the time during which a member is considered new (in minutes, 0 to disable the ban)
            case 'newMemberTime':
                await client.functions.db.setConfig('moderation.newMemberTimeDelimiter', await askNumber(locale.prompts.enterNewMemberTime, Math.round(moderationConfig.newMemberTimeDelimiter / 60000), 0) * 60000);
                break;

            // If the user wants to change the duration of the ban (in minutes, as 0 would make it permanent)
            case 'banDuration':
                await client.functions.db.setConfig('moderation.newInfractorBanDuration', await askNumber(locale.prompts.enterBanDuration, Math.round(moderationConfig.newInfractorBanDuration / 60000), 1) * 60000);
                break;
        };
    };
};
