// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                         // Prompts of the console
import { getSharedLocale, clearConsole, getStatusText } from '../../shared/utils.js';    // Shared functions of the menus
import { getLocale, offerResettingAbsent, offerResettingAll } from './utils.js';    // Functions of the engagement submenus

// Submenu to configure the statistics
export default async function statisticsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale().statisticsMenu;

        // Stores the current settings
        const leveling = await client.functions.db.getConfig('leveling');

        // Shows the explanation header
        console.log(`📊 ${locale.headerMessage}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: `💬 ${locale.choices.collectMessagesCount}: ${getStatusText(leveling.collectMessagesCount)}`, value: 'collectMessagesCount' },
                { name: `🎙️  ${locale.choices.collectVoiceTime}: ${getStatusText(leveling.collectVoiceTime)}`, value: 'collectVoiceTime' },
                { name: `💾 ${locale.choices.preserveStats}: ${getStatusText(leveling.preserveStats)}`, value: 'preserveStats' },
                { name: `🧹 ${locale.choices.resetMessagesCount}`, value: 'resetMessagesCount' },
                { name: `🧹 ${locale.choices.resetVoiceTime}`, value: 'resetVoiceTime' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return to the engagement menu
            case 'return': {

                // Imports the engagement menu
                const engagementMenu = await import('../engagement.js');

                // Returns to the engagement menu
                return await engagementMenu.default();
            };

            // If the user wants to enable or disable the collection of a statistic
            case 'collectMessagesCount':
            case 'collectVoiceTime':

                // Switches the chosen setting
                await client.functions.db.setConfig(`leveling.${action}`, !leveling[action]);

                // Exits the switch
                break;

            // If the user wants to change whether the statistics of the members who leave are preserved
            case 'preserveStats':

                // Changes the setting
                await client.functions.db.setConfig('leveling.preserveStats', !leveling.preserveStats);

                // If it has been disabled, offers to reset the statistics of the members that are no longer in the guild
                if (leveling.preserveStats) await offerResettingAbsent(['aproxVoiceTime', 'messagesCount'], locale.resetAbsent);

                // Exits the switch
                break;

            // If the user wants to reset the sent messages of all the members
            case 'resetMessagesCount':

                // Offers to reset the messages count of all the members
                await offerResettingAll(['messagesCount'], locale.resetAll.messagesCount);

                // Exits the switch
                break;

            // If the user wants to reset the voice time of all the members
            case 'resetVoiceTime':

                // Offers to reset the voice time of all the members
                await offerResettingAll(['aproxVoiceTime'], locale.resetAll.aproxVoiceTime);

                // Exits the switch
                break;
        };
    };
};
