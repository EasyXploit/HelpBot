// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                     // Prompts of the console
import { clearConsole, getStatusText, setCommandStatus, getPromptSignal } from '../shared/utils.js';    // Shared functions of the menus
import { hasCommandOptions, commandOptionsMenu } from '../shared/commandOptions.js';                    // Menu of the options of the commands
import { checkBans, checkTimeouts, stopInterval, startInterval } from '../../loaders/intervals.js';     // Functions of the intervals
import reportsMenu from './moderation/reports.js';                              // Submenu of the reports
import filtersMenu, { getFiltersSummary } from './moderation/filters.js';       // Submenu of the filters, and its summary
import rulesMenu, { getRulesSummary } from './moderation/rules.js';             // Submenu of the rules, and its summary
import forbiddenNamesMenu, { getForbiddenNamesCount } from './moderation/forbiddenNames.js';            // Submenu of the forbidden names, and their count
import newMembersMenu from './moderation/newMembers.js';                        // Submenu of the new members
import antiRaidMenu, { getAntiRaidSummary } from './moderation/antiRaid.js';    // Submenu of the anti-raid system, and its summary
import reasonsMenu, { getReasonsCount } from './moderation/reasons.js';         // Submenu of the reasons, and their count

// Stores the name of the parent menu
const parentMenuName = new URL(import.meta.url).pathname.split('/').slice(-2, -1)[0];

// Stores the name of the menu
const menuName = new URL(import.meta.url).pathname.split('/').pop().replace('.js', '');

// Exports a default function
export default async (beforeError) => {

    try {

        // Stores the translations of the bot
        const locale = client.locale.lib.menus[parentMenuName].submenus[menuName];

        // Function to ask if the user wants to expire programmed to expire sanctions, and to do it if the user wants
        async function questionIfExpireSancions() {

            // Clears the console
            await clearConsole();

            // Asks the user if wants to expire programmed to expire sanctions
            global.currentPrompt = await select({
                message: `${locale.choices.changeModuleStatus.wantsToExpireSanctions}:`,
                choices: [
                    {
                        name: `🟢 ${locale.choices.changeModuleStatus.affirmativeAnswer}`,
                        value: 'yes'
                    },
                    {
                        name: `🔴 ${locale.choices.changeModuleStatus.negativeAnswer}`,
                        value: 'no'
                    }
                ]
            }, { signal: getPromptSignal() });

            // If the user wants to expire programmed to expire sanctions
            if (global.currentPrompt === 'yes') {

                // Expires programmed to expire bans
                await checkBans(true);

                // Expires programmed to expire timeouts
                await checkTimeouts(true);
            };
        };

        // Function to draw the menu
        async function drawMenu() {

            // Clears the console
            await clearConsole();

            // Shows an error message if one occurred
            if (beforeError) console.log(`❌ ${locale.errorMessage}.\n`);

            // Shows the stack of the error, if not in production
            if (beforeError && process.env.NODE_ENV !== 'production') logger.error(`${beforeError.stack}\n`);

            // Gets the current configuration status
            const isModuleEnabled = await client.functions.db.getConfig('system.modules.moderation');

            // Gets the current automod enabled status
            const automodEnabled = await client.functions.db.getConfig('moderation.automodEnabled');

            // Gets the current manual moderation enabled status
            const manualModerationEnabled = await client.functions.db.getConfig('moderation.manualModerationEnabled');

            // Gets whether a generic name is shown instead of the moderator in the private messages
            const moderatorPrivacy = await client.functions.db.getConfig('moderation.moderatorPrivacy');

            // Stores the settings of the reports
            const reportsConfig = await client.functions.db.getConfig('moderation.reports');

            // Shows a text explaining the module
            console.log(`⚖️  ${locale.headerMessage}.\n`);

            // Generates choices list for the moderation menu
            const choices = [
                {
                    name: isModuleEnabled ? `🔴 ${locale.choices.changeModuleStatus.disable}` : `🟢 ${locale.choices.changeModuleStatus.enable}`,
                    value: 'changeModuleStatus'
                },
                {
                    name: automodEnabled ? `🔴 ${locale.choices.changeAutomodStatus.disable}` : `🟢 ${locale.choices.changeAutomodStatus.enable}`,
                    value: 'changeAutomodStatus'
                },
                {
                    name: manualModerationEnabled ? `🔴 ${locale.choices.changeManualModerationStatus.disable}` : `🟢 ${locale.choices.changeManualModerationStatus.enable}`,
                    value: 'changeManualModerationStatus'
                },
                {
                    name: `🕵️  ${locale.choices.moderatorPrivacy}: ${getStatusText(moderatorPrivacy)}`,
                    value: 'moderatorPrivacy'
                },
                {
                    name: `🛡️  ${locale.choices.filters}: ${await getFiltersSummary()}`,
                    value: 'filters'
                },
                {
                    name: `📏 ${locale.choices.sanctionRules} (${await getRulesSummary()})`,
                    value: 'sanctionRules'
                },
                {
                    name: `🚫 ${locale.choices.forbiddenNames} (${await getForbiddenNamesCount()})`,
                    value: 'forbiddenNames'
                },
                {
                    name: `🆕 ${locale.choices.newMembers}`,
                    value: 'newMembers'
                },
                {
                    name: `🌊 ${locale.choices.antiRaid}: ${await getAntiRaidSummary()}`,
                    value: 'antiRaid'
                },
                {
                    name: `📝 ${locale.choices.reasons} (${await getReasonsCount()})`,
                    value: 'reasons'
                },
                {
                    name: `📢 ${locale.choices.reports}: ${getStatusText(reportsConfig && reportsConfig.enabled)}`,
                    value: 'reports'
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
                        await client.functions.db.setConfig('system.modules.moderation', !isModuleEnabled);

                        // Gets the total of temporary bans
                        const totalBans = (await client.functions.db.getData('ban')).filter(banData => banData.untilTimestamp).length;

                        // Gets the total of timeouts
                        const totalTimeouts = (await client.functions.db.getData('timeout')).length;

                        // Gets the total pending to expire sanctions
                        const totalPendingToExpireSanctions = totalBans + totalTimeouts;

                        // If there are pending to expire sanctions and the module is being disabled
                        if (isModuleEnabled && totalPendingToExpireSanctions > 0) {

                            // Asks the user if wants to expire programmed to expire sanctions
                            await questionIfExpireSancions();
                        };

                        // If the module is being disabled
                        if (isModuleEnabled) {

                            // Stops the interval that checks the timeouts
                            stopInterval('checkTimeouts');

                            // Stops the interval that checks the bans
                            stopInterval('checkBans');

                            // Stops the interval that checks the usernames
                            stopInterval('checkUsernames');

                        // If the module is being enabled
                        } else {

                            // Starts the interval that checks the timeouts
                            startInterval('checkTimeouts');

                            // Starts the interval that checks the bans
                            startInterval('checkBans');

                            // Starts the interval that checks the usernames
                            startInterval('checkUsernames');
                        };

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to change the automod status
                    case 'changeAutomodStatus':

                        // Changes the automod status
                        await client.functions.db.setConfig('moderation.automodEnabled', !automodEnabled);

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to change the manual moderation status
                    case 'changeManualModerationStatus':

                        // Changes the manual moderation status
                        await client.functions.db.setConfig('moderation.manualModerationEnabled', !manualModerationEnabled);

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to change whether a generic name is shown instead of the moderator in the private messages
                    case 'moderatorPrivacy':

                        // Changes the setting
                        await client.functions.db.setConfig('moderation.moderatorPrivacy', !moderatorPrivacy);

                        // Redraws the menu
                        await drawMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the filters of the automatic moderation
                    case 'filters':

                        // Shows the filters menu
                        await filtersMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the sanction rules of the automatic moderation
                    case 'sanctionRules':

                        // Shows the sanction rules menu
                        await rulesMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the forbidden names of the members
                    case 'forbiddenNames':

                        // Shows the forbidden names menu
                        await forbiddenNamesMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the ban of the new members who send invites by private message
                    case 'newMembers':

                        // Shows the new members menu
                        await newMembersMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the waves of accounts and the lockdowns
                    case 'antiRaid':

                        // Shows the waves of accounts menu
                        await antiRaidMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the predefined reasons
                    case 'reasons':

                        // Shows the reasons menu
                        await reasonsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to configure the reports
                    case 'reports':

                        // Shows the reports menu
                        await reportsMenu();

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
            console.log(`⚖️  ${locale.setCommandsMenu.headerMessage}.\n`);

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.setCommandsMenu.promptMessage}:`,
                choices: [
                    {
                        name: `🗨️  ${locale.setCommandsMenu.choices.chatCommands}`,
                        value: 'chatCommands'
                    },
                    {
                        name: `✉️  ${locale.setCommandsMenu.choices.messageCommands}`,
                        value: 'messageCommands'
                    },
                    {
                        name: `👤 ${locale.setCommandsMenu.choices.userCommands}`,
                        value: 'userCommands'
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

                    // If the user wants to set the message commands
                    case 'messageCommands':

                        // Shows the set message commands menu
                        await setMessageCommandsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to set the user commands
                    case 'userCommands':

                        // Shows the set user commands menu
                        await setUserCommandsMenu();

                        // Exits the switch
                        break;

                    // If the user wants to go back to the moderation module menu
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
            console.log(`⚖️  ${locale.setCommandsMenu.setChatCommandsMenu.headerMessage}.\n`);

            // Gets commands config
            const commandsConfig = await client.functions.db.getConfig('commands');

            // Filters command keys that belong to this module
            const commandKeys = Object.keys(commandsConfig.chatCommands).filter(
                cmdName => commandsConfig.chatCommands[cmdName].module === 'moderation'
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

        // Function to show the message commands menu
        async function setMessageCommandsMenu() {

            // Clears the console
            await clearConsole();

            // Shows the explanation header
            console.log(`⚖️  ${locale.setCommandsMenu.setMessageCommandsMenu.headerMessage}.\n`);

            // Gets commands config
            const commandsConfig = await client.functions.db.getConfig('commands');

            // Filters command keys that belong to this module
            const commandKeys = Object.keys(commandsConfig.messageCommands).filter(
                cmdName => commandsConfig.messageCommands[cmdName].module === 'moderation'
            );

            // Generates choices list
            const choices = [];

            // Loops through each command key of the module
            for (const cmdName of commandKeys) {

                // Gets whether the command is enabled
                const isEnabled = commandsConfig.messageCommands[cmdName].enabled;

                // Sets the status text according to the enabled status
                const statusText = getStatusText(isEnabled);

                // Gets the localized name of the command, or defaults to the key name
                const locName = client.locale.handlers.commands.messageCommands[cmdName]?.appData?.name || cmdName;

                // Pushes the command option to the choices list (with a gear if it has options to configure)
                choices.push({
                    name: `${locName} [${statusText}]${hasCommandOptions('messageCommands', cmdName) ? ' ⚙️' : ''}`,
                    value: cmdName
                });
            };

            // Adds return option to the list
            choices.push({
                name: `↩️  ${locale.setCommandsMenu.setMessageCommandsMenu.choices.return}`,
                value: 'return'
            });

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.setCommandsMenu.setMessageCommandsMenu.promptMessage}:`,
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
                    if (hasCommandOptions('messageCommands', result)) await commandOptionsMenu('messageCommands', result);
                    else await setCommandStatus('messageCommands', result, !commandsConfig.messageCommands[result].enabled);

                    // Reloads the message commands configuration menu
                    await setMessageCommandsMenu();
                };

            // When an error occurs
            }).catch(async (error) => {

                // Runs this menu again, passing the error
                await client.functions.menus[parentMenuName](error, menuName);

                // Logs an error message if one occurred
                logger.error(`An error occurred while loading the menu: ${error.stack}`);
            });
        };

        // Function to show the user commands menu
        async function setUserCommandsMenu() {

            // Clears the console
            await clearConsole();

            // Shows the explanation header
            console.log(`⚖️  ${locale.setCommandsMenu.setUserCommandsMenu.headerMessage}.\n`);

            // Gets commands config
            const commandsConfig = await client.functions.db.getConfig('commands');

            // Filters command keys that belong to this module
            const commandKeys = Object.keys(commandsConfig.userCommands).filter(
                cmdName => commandsConfig.userCommands[cmdName].module === 'moderation'
            );

            // Generates choices list
            const choices = [];

            // Loops through each command key of the module
            for (const cmdName of commandKeys) {

                // Gets whether the command is enabled
                const isEnabled = commandsConfig.userCommands[cmdName].enabled;

                // Sets the status text according to the enabled status
                const statusText = getStatusText(isEnabled);

                // Gets the localized name of the command, or defaults to the key name
                const locName = client.locale.handlers.commands.userCommands[cmdName]?.appData?.name || cmdName;

                // Pushes the command option to the choices list (with a gear if it has options to configure)
                choices.push({
                    name: `${locName} [${statusText}]${hasCommandOptions('userCommands', cmdName) ? ' ⚙️' : ''}`,
                    value: cmdName
                });
            };

            // Adds return option to the list
            choices.push({
                name: `↩️  ${locale.setCommandsMenu.setUserCommandsMenu.choices.return}`,
                value: 'return'
            });

            // Shows the select menu
            global.currentPrompt = select({
                message: `${locale.setCommandsMenu.setUserCommandsMenu.promptMessage}:`,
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
                    if (hasCommandOptions('userCommands', result)) await commandOptionsMenu('userCommands', result);
                    else await setCommandStatus('userCommands', result, !commandsConfig.userCommands[result].enabled);

                    // Reloads the user commands configuration menu
                    await setUserCommandsMenu();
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
