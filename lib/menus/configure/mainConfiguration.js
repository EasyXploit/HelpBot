// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                            // Prompts of the console
import { getPromptSignal } from '../shared/utils.js';                                  // Shared functions of the menus
import { getLocale, clearConsole } from './mainConfiguration/utils.js';                // Functions of the main configuration submenus
import selectLanguageMenu from './mainConfiguration/language.js';                      // Submenu of the language
import commandNamesLanguageMenu from './mainConfiguration/commandNamesLanguage.js';    // Submenu of the language of the command names
import discordTokenMenu from './mainConfiguration/discordToken.js';                    // Submenu of the token of Discord
import setPingThresholdMenu from './mainConfiguration/pingThreshold.js';               // Submenu of the ping threshold
import botManagersMenu from './mainConfiguration/botManagers.js';                      // Submenu of the bot managers
import recordsMenu from './mainConfiguration/records.js';                              // Submenu of the records
import presenceMenu from './mainConfiguration/presence.js';                            // Submenu of the presence
import ignoredCommandsMenu from './mainConfiguration/ignoredCommands.js';              // Submenu of the ignored commands
import colorPaletteMenu from './mainConfiguration/colorPalette.js';                    // Submenu of the color palette
import timeZoneMenu from './mainConfiguration/timeZone.js';                            // Submenu of the time zone

// Stores the name of the parent menu
const parentMenuName = new URL(import.meta.url).pathname.split('/').slice(-2, -1)[0];

// Stores the name of the menu
const menuName = new URL(import.meta.url).pathname.split('/').pop().replace('.js', '');

// Exports a default function
export default async (beforeError) => {

    try {

        // Function to draw the menu
        async function drawMenu() {

            // Clears the console
            await clearConsole();

            // Gets the current locale translations
            const currentLocale = getLocale();

            // Shows an error message if one occurred
            if (beforeError) {

                // Prints the error message
                console.log(`❌ ${currentLocale.errorMessage}.\n`);

                // Logs the error if not in production
                if (process.env.NODE_ENV !== 'production') logger.error(`${beforeError.stack}\n`);

                // Clears the error so it doesn't persist
                beforeError = null;
            };

            // Shows a text explaining the module
            console.log(`🔧 ${currentLocale.headerMessage}.\n`);

            // Shows the select menu
            global.currentPrompt = select({
                message: `${currentLocale.promptMessage}:`,
                choices: [
                    {
                        name: `🌐 ${currentLocale.choices.language}`,
                        value: 'language'
                    },
                    {
                        name: `🏷️  ${currentLocale.choices.commandNamesLanguage}`,
                        value: 'commandNamesLanguage'
                    },
                    {
                        name: `🔑 ${currentLocale.choices.discordToken}`,
                        value: 'discordToken'
                    },
                    {
                        name: `⚡ ${currentLocale.choices.pingMsTreshold}`,
                        value: 'pingMsTreshold'
                    },
                    {
                        name: `🛡️  ${currentLocale.choices.botManagers}`,
                        value: 'botManagers'
                    },
                    {
                        name: `🗄️  ${currentLocale.choices.records}`,
                        value: 'records'
                    },
                    {
                        name: `🎭 ${currentLocale.choices.presence}`,
                        value: 'presence'
                    },
                    {
                        name: `🚫 ${currentLocale.choices.ignoredCommands}`,
                        value: 'ignoredCommands'
                    },
                    {
                        name: `🎨 ${currentLocale.choices.colorPalette}`,
                        value: 'colorPalette'
                    },
                    {
                        name: `🕒 ${currentLocale.choices.timeZone}`,
                        value: 'timeZone'
                    },
                    {
                        name: `↩️  ${currentLocale.choices.return}`,
                        value: 'return'
                    }
                ]
            }, { signal: getPromptSignal() });

            // When the user selects an option
            global.currentPrompt.then(async (result) => {

                // Evaluates the selected option
                switch (result) {

                    // If the user wants to select a language
                    case 'language':

                        // Shows the language selection menu
                        await selectLanguageMenu();

                        // Exits the switch
                        break;

                    // If the user wants to select the language of the command names
                    case 'commandNamesLanguage':

                        // Shows the language of the command names menu
                        await commandNamesLanguageMenu();

                        // Exits the switch
                        break;

                    // If the user wants to change the token of Discord
                    case 'discordToken':

                        // Shows the token menu
                        await discordTokenMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure ping threshold
                    case 'pingMsTreshold':

                        // Shows the ping threshold configuration menu
                        await setPingThresholdMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure bot managers
                    case 'botManagers':

                        // Shows the bot managers menu
                        await botManagersMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure records/logs
                    case 'records':

                        // Shows the logging records menu
                        await recordsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure bot presence
                    case 'presence':

                        // Shows the presence configuration menu
                        await presenceMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure ignored commands
                    case 'ignoredCommands':

                        // Shows the ignored commands configuration menu
                        await ignoredCommandsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure color palette
                    case 'colorPalette':

                        // Shows the color palette configuration menu
                        await colorPaletteMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the time zone
                    case 'timeZone':

                        // Shows the time zone configuration menu
                        await timeZoneMenu();

                        // Exits the switch
                        break;

                    // If the user wants to return to the main menu
                    case 'return':

                        // Shows the main configure menu
                        await client.functions.menus.configure();

                        // Exits the switch
                        break;
                };

            // When an error occurs
            }).catch(async (error) => {

                // Runs this menu again, passing the error
                await client.functions.menus[parentMenuName](error, menuName);

                // Logs an error message if one occurred
                logger.error(`An error occurred while loading the menu: ${error.stack}`);
            });
        };

        // Draws the menu for the first time
        await drawMenu();

    } catch (error) {

        // Runs this menu again, passing the error
        await client.functions.menus[parentMenuName](error, menuName);

        // Logs an error message if one occurred
        logger.error(`An error occurred while loading the menu: ${error.stack}`);
    };
};
