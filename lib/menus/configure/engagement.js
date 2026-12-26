// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                  // Prompts of the console
import { clearConsole, getStatusText, setCommandStatus, getPromptSignal } from '../shared/utils.js';    // Shared functions of the menus
import { hasCommandOptions, commandOptionsMenu } from '../shared/commandOptions.js';                    // Menu of the options of the commands
import { stopInterval, startInterval } from '../../loaders/intervals.js';    // Functions to stop and start the intervals
import experienceMenu from './engagement/experience.js';                     // Submenu of the experience
import statisticsMenu from './engagement/statistics.js';                     // Submenu of the statistics
import { offerRewardsUpdate } from './engagement/utils.js';                  // Offer to update the reward roles

// Stores the name of the parent menu
const parentMenuName = new URL(import.meta.url).pathname.split('/').slice(-2, -1)[0];

// Stores the name of the menu
const menuName = new URL(import.meta.url).pathname.split('/').pop().replace('.js', '');

// Exports a default function
export default async (beforeError) => {

    try {

        // Stores the translations of the bot
        const locale = client.locale.lib.menus[parentMenuName].submenus[menuName];

        // Function to draw the menu
        async function drawMenu() {

            // Clears the console
            await clearConsole();

            // Shows an error message if one occurred
            if (beforeError) console.log(`❌ ${locale.errorMessage}.\n`);

            // Shows the stack of the error, if not in production
            if (beforeError && process.env.NODE_ENV !== 'production') logger.error(`${beforeError.stack}\n`);

            // Gets whether the module is enabled
            const isModuleEnabled = await client.functions.db.getConfig('system.modules.engagement');

            // Gets whether the experience system is enabled
            const experienceSystemEnabled = await client.functions.db.getConfig('leveling.experienceSystemEnabled');

            // Gets which statistics are collected
            const collectedStatistics = [await client.functions.db.getConfig('leveling.collectMessagesCount'), await client.functions.db.getConfig('leveling.collectVoiceTime')];

            // Shows a text explaining the module
            console.log(`💬 ${locale.headerMessage}.\n`);

            // Stores the choices of the menu
            const choices = [
                {
                    name: isModuleEnabled ? `🔴 ${locale.choices.changeModuleStatus.disable}` : `🟢 ${locale.choices.changeModuleStatus.enable}`,
                    value: 'changeModuleStatus'
                },
                {
                    name: `⭐ ${locale.choices.experience}: ${getStatusText(experienceSystemEnabled)}`,
                    value: 'experience'
                },
                {
                    name: `📊 ${locale.choices.statistics}: ${collectedStatistics.filter(Boolean).length}/${collectedStatistics.length}`,
                    value: 'statistics'
                },
                {
                    name: `⌨️  ${locale.choices.setCommands}`,
                    value: 'setCommands'
                },
                {
                    name: `↩️  ${locale.choices.return}`,
                    value: 'return'
                }
            ];

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.promptMessage}:`,
                choices: choices
            }, { signal: getPromptSignal() });

            // When the user selects an option
            global.currentPrompt.then(async (result) => {

                // When the user selects an option
                switch (result) {

                    // If the user wants to change the module status
                    case 'changeModuleStatus':

                        // Changes the module status
                        await client.functions.db.setConfig('system.modules.engagement', !isModuleEnabled);

                        // Offers to update the reward roles, if the experience system has been enabled or disabled with the module
                        await offerRewardsUpdate(isModuleEnabled && experienceSystemEnabled, !isModuleEnabled && experienceSystemEnabled);

                        // If the module is being disabled
                        if (isModuleEnabled) {

                            // Stops the interval that updates the voice time
                            stopInterval('updateVoiceTime');

                            // Deletes the object of user voice states if it exists
                            if (client.usersVoiceStates) delete client.usersVoiceStates;

                        // If the module is being enabled
                        } else {

                            // Starts the interval that updates the voice time
                            startInterval('updateVoiceTime');

                            // Loads the members that are already in voice channels, so they earn without having to change their voice state (if monitoring)
                            if (await client.functions.db.getConfig('leveling.rewardVoice')) await client.functions.leveling.loadVoiceStates();
                        };

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the experience system
                    case 'experience':

                        // Shows the experience menu
                        await experienceMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the statistics
                    case 'statistics':

                        // Shows the statistics menu
                        await statisticsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to set the commands
                    case 'setCommands':

                        // Shows the set commands menu
                        await setCommandsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to go back to the main menu
                    case 'return':

                        // Shows the main menu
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

        // Function to show the set commands menu
        async function setCommandsMenu() {

            // Clears the console
            await clearConsole();

            // Shows the explanation header
            console.log(`💬 ${locale.setCommandsMenu.headerMessage}.\n`);

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.setCommandsMenu.promptMessage}:`,
                choices: [
                    {
                        name: `🗨️  ${locale.setCommandsMenu.choices.chatCommands}`,
                        value: 'chatCommands'
                    },
                    {
                        name: `↩️  ${locale.setCommandsMenu.choices.return}`,
                        value: 'return'
                    }
                ]
            }, { signal: getPromptSignal() });

            // When the user selects an option
            global.currentPrompt.then(async (result) => {

                // When the user selects an option
                switch (result) {

                    // If the user wants to set the chat commands
                    case 'chatCommands':

                        // Shows the set chat commands menu
                        await setChatCommandsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to go back to the utilities module menu
                    case 'return':

                        // Shows the main menu
                        await drawMenu();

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

        // Function to show the chat commands menu
        async function setChatCommandsMenu() {
            // Clears the console
            await clearConsole();

            // Shows the explanation header
            console.log(`💬 ${locale.setCommandsMenu.setChatCommandsMenu.headerMessage}.\n`);

            // Gets commands config
            const commandsConfig = await client.functions.db.getConfig('commands');

            // Filters command keys that belong to this module
            const commandKeys = Object.keys(commandsConfig.chatCommands).filter(
                cmdName => commandsConfig.chatCommands[cmdName].module === 'engagement'
            );

            // Generates choices list
            const choices = [];

            // Loops through each command key of the module
            for (const cmdName of commandKeys) {

                // Gets whether the command is enabled
                const isEnabled = commandsConfig.chatCommands[cmdName].enabled;

                // Sets the status text according to the enabled status
                const statusText = getStatusText(isEnabled);

                // Gets the localized name of the command, or defaults to the key name
                const locName = client.locale.handlers.commands.chatCommands[cmdName]?.appData?.name || cmdName;

                // Pushes the command option to the choices list (with a gear if it has options to configure)
                choices.push({
                    name: `${locName} [${statusText}]${hasCommandOptions('chatCommands', cmdName) ? ' ⚙️' : ''}`,
                    value: cmdName
                });
            };

            // Adds return option to the list
            choices.push({
                name: `↩️  ${locale.setCommandsMenu.setChatCommandsMenu.choices.return}`,
                value: 'return'
            });

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.setCommandsMenu.setChatCommandsMenu.promptMessage}:`,
                choices: choices
            }, { signal: getPromptSignal() });

            // When the user selects an option
            global.currentPrompt.then(async (result) => {

                // If the user wants to go back to the set commands menu
                if (result === 'return') {

                    // Shows the set commands menu
                    await setCommandsMenu();

                // Otherwise, toggle the command status
                } else {

                    // If the command has options, shows its menu, and otherwise enables or disables it (in the database and in the loaded commands)
                    if (hasCommandOptions('chatCommands', result)) await commandOptionsMenu('chatCommands', result);
                    else await setCommandStatus('chatCommands', result, !commandsConfig.chatCommands[result].enabled);

                    // Reloads the chat commands configuration menu
                    await setChatCommandsMenu();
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
