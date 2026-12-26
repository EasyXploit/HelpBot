// Imports the necessary libraries
import { select } from '@inquirer/prompts';                      // Prompts of the console
import { clearConsole, askNumber } from '../shared/utils.js';    // Shared functions of the menus
import { loadScheduledMessages } from 'helpbot/loaders';         // Loader of the scheduled messages
import messagesMenu, { rotationChannelsMenu } from './scheduledMessages/messages.js';    // Submenus of the scheduled messages and of their rotation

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
            const isModuleEnabled = await client.functions.db.getConfig('system.modules.scheduledMessages');

            // Gets the scheduled messages
            const configuredMessages = await client.functions.db.getConfig('scheduledMessages.configuredMessages') || [];

            // Gets the minimum time between the messages of the same channel
            const minimumTimeBetween = await client.functions.db.getConfig('scheduledMessages.minimumTimeBetween');

            // Shows a text explaining the module
            console.log(`📅 ${locale.headerMessage}.\n`);

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.promptMessage}:`,
                choices: [
                    {
                        name: isModuleEnabled ? `🔴 ${locale.choices.changeModuleStatus.disable}` : `🟢 ${locale.choices.changeModuleStatus.enable}`,
                        value: 'changeModuleStatus'
                    },
                    {
                        name: `📋 ${locale.choices.messages} (${configuredMessages.length})`,
                        value: 'messages'
                    },
                    {
                        name: `🔄 ${locale.choices.rotation}`,
                        value: 'rotation'
                    },
                    {
                        name: `⏳ ${locale.choices.minimumTimeBetween}: ${client.functions.utils.formatDuration(minimumTimeBetween)}`,
                        value: 'minimumTimeBetween'
                    },
                    {
                        name: `↩️  ${locale.choices.return}`,
                        value: 'return'
                    }
                ]
            });

            // When the user selects an option
            global.currentPrompt.then(async (result) => {

                // When the user selects an option
                switch (result) {

                    // If the user wants to change the module status
                    case 'changeModuleStatus':

                        // Changes the module status
                        await client.functions.db.setConfig('system.modules.scheduledMessages', !isModuleEnabled);

                        // If the module is being disabled
                        if (isModuleEnabled) {

                            // Stops the intervals that send the scheduled messages
                            if (client.scheduledMessageIntervals) client.scheduledMessageIntervals.forEach(interval => clearInterval(interval));

                            // Empties the list of intervals
                            client.scheduledMessageIntervals = [];

                        // If the module is being enabled
                        } else {

                            // Loads the scheduled messages, if some are configured
                            if (await client.functions.db.getConfig('system.modules.scheduledMessages')) await loadScheduledMessages();
                        };

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to manage the scheduled messages
                    case 'messages':

                        // Shows the scheduled messages menu
                        await messagesMenu();

                        // Shows this menu again
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the rotation of the channels
                    case 'rotation':

                        // Shows the rotation menu
                        await rotationChannelsMenu();

                        // Shows this menu again
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to change the minimum time between the messages of the same channel (in minutes, 0 to disable it)
                    case 'minimumTimeBetween':

                        // Asks for it and stores it
                        await client.functions.db.setConfig('scheduledMessages.minimumTimeBetween', await askNumber(locale.prompts.enterMinimumTimeBetween, Math.round(minimumTimeBetween / 60000), 0, 1440) * 60000);

                        // Redraws the menu
                        await drawMenu();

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

        // Draws the menu
        await drawMenu();

    } catch (error) {

        // Runs this menu again, passing the error
        await client.functions.menus[parentMenuName](error, menuName);

        // Logs an error message if one occurred
        logger.error(`An error occurred while loading the menu: ${error.stack}`);
    };
};
