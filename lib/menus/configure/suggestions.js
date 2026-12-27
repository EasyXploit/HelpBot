// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, wait, getStatusText, getChannelText, getRoleText, getMemberText, selectChannel, selectRole, selectMember, askNumber, setCommandStatus } from '../shared/utils.js';    // Shared functions of the menus

// Stores the commands of the module, by their type
const MODULE_COMMANDS = { chatCommands: ['suggest', 'suggestions'], messageCommands: ['manageSuggestion'] };

// Stores the changes of status that can be notified to the authors
const NOTIFIED_STATUSES = ['approved', 'rejected', 'implemented', 'removed'];

// Function to get the translations of the suggestions menu
function getLocale() {

    // Returns the translations of the menu
    return client.locale.lib.menus.configure.submenus.suggestions;
};

// Function to get the text that shows a member or a role that can manage the suggestions
async function getManagerText(managerId) {

    // If it is a role, returns its name
    if (client.baseGuild.roles.cache.has(managerId)) return `👥 ${getRoleText(managerId)}`;

    // Otherwise, returns the name of the member (or its ID, if it is not found)
    return `👤 ${await getMemberText(managerId)}`;
};

// Menu to configure the suggestions
export default async function suggestionsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores whether the module is enabled
        const isModuleEnabled = await client.functions.db.getConfig('system.modules.suggestions');

        // Stores the current settings
        const suggestionsConfig = await client.functions.db.getConfig('suggestions');

        // Shows the explanation header
        console.log(`💡 ${locale.headerMessage}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: isModuleEnabled ? `🔴 ${locale.choices.disable}` : `🟢 ${locale.choices.enable}`, value: 'toggle' },
                { name: `#️⃣  ${locale.choices.channel}: ${getChannelText(suggestionsConfig.channelId)}`, value: 'channel' },
                { name: `✍️  ${locale.choices.createFromChannel}: ${getStatusText(suggestionsConfig.createFromChannel)}`, value: 'createFromChannel' },
                { name: `🗳️  ${locale.choices.allowSelfVote}: ${getStatusText(suggestionsConfig.allowSelfVote)}`, value: 'allowSelfVote' },
                { name: `🧵 ${locale.choices.threads}: ${getStatusText(suggestionsConfig.threads)}`, value: 'threads' },
                { name: `✅ ${locale.choices.managers} (${suggestionsConfig.managers.length > 0 ? suggestionsConfig.managers.length : locale.prompts.managersByPermission})`, value: 'managers' },
                { name: `🛡️  ${locale.choices.moderators} (${suggestionsConfig.moderators.length > 0 ? suggestionsConfig.moderators.length : locale.prompts.managersByPermission})`, value: 'moderators' },
                { name: `📏 ${locale.choices.limits}`, value: 'limits' },
                { name: `📨 ${locale.choices.notifyAuthor}`, value: 'notifyAuthor' },
                { name: `📝 ${locale.choices.rejectTemplates} (${suggestionsConfig.rejectTemplates.length})`, value: 'rejectTemplates' },
                { name: `📦 ${locale.choices.resolvedAction}: ${locale.resolvedActionOptions[suggestionsConfig.resolvedAction]}`, value: 'resolvedAction' },
                { name: `🔨 ${locale.choices.removeOnBan}: ${locale.removeOnBanOptions[suggestionsConfig.removeOnBan]}`, value: 'removeOnBan' },
                { name: `🚪 ${locale.choices.removeOnLeave}: ${getStatusText(suggestionsConfig.removeOnLeave)}`, value: 'removeOnLeave' },
                { name: `⌨️  ${locale.choices.setCommands}`, value: 'setCommands' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return to the configuration menu
            case 'return':

                // Returns to the configuration menu
                return await client.functions.menus.configure();

            // If the user wants to enable or disable the module
            case 'toggle': {

                // If it is being enabled without a channel, warns that it has to be configured first
                if (!isModuleEnabled && !suggestionsConfig.channelId) {

                    // Shows an error, as there is no channel
                    console.log(`\n❌ ${locale.prompts.noChannelError}.`);

                    // Waits 3 seconds
                    await wait(3);

                    // Exits the switch
                    break;
                };

                // Changes the status of the module
                await client.functions.db.setConfig('system.modules.suggestions', !isModuleEnabled);

                // Exits the switch
                break;
            };

            // If the user wants to change the suggestions channel
            case 'channel': {

                // Asks for the channel
                const channelId = await selectChannel([discord.ChannelType.GuildText]);

                // If a channel was selected
                if (channelId) {

                    // Stores the channel
                    await client.functions.db.setConfig('suggestions.channelId', channelId);

                    // Shows a success message
                    console.log(`\n🟢 ${locale.prompts.channelSuccess}`);

                    // Waits 2 seconds
                    await wait(2);
                };

                // Exits the switch
                break;
            };

            // If the user wants to change whether writing in the channel creates suggestions
            case 'createFromChannel':

                // Switches the setting
                await client.functions.db.setConfig('suggestions.createFromChannel', !suggestionsConfig.createFromChannel);

                // Exits the switch
                break;

            // If the user wants to change whether the authors can vote their own suggestions
            case 'allowSelfVote':

                // Switches the setting
                await client.functions.db.setConfig('suggestions.allowSelfVote', !suggestionsConfig.allowSelfVote);

                // Exits the switch
                break;

            // If the user wants to change whether a thread is opened to discuss each suggestion
            case 'threads':

                // Switches the setting
                await client.functions.db.setConfig('suggestions.threads', !suggestionsConfig.threads);

                // Exits the switch
                break;

            // If the user wants to change whether the suggestions in voting of the members who leave are deleted
            case 'removeOnLeave':

                // Switches the setting
                await client.functions.db.setConfig('suggestions.removeOnLeave', !suggestionsConfig.removeOnLeave);

                // Exits the switch
                break;

            // If the user wants to change what happens to the message of a suggestion when it is resolved
            case 'resolvedAction': {

                // Asks for the option
                const option = await select({
                    message: `${locale.prompts.selectResolvedAction}:`,
                    choices: Object.keys(locale.resolvedActionOptions).map(value => ({ name: locale.resolvedActionOptions[value], value: value })),
                    default: suggestionsConfig.resolvedAction
                });

                // Stores it
                await client.functions.db.setConfig('suggestions.resolvedAction', option);

                // Exits the switch
                break;
            };

            // If the user wants to configure the members and roles that can resolve or moderate the suggestions
            case 'managers':
            case 'moderators':

                // Shows the menu of the members and roles of that setting
                await allowedMenu(action);

                // Exits the switch
                break;

            // If the user wants to configure the limits
            case 'limits':

                // Shows the menu of the limits
                await limitsMenu();

                // Exits the switch
                break;

            // If the user wants to configure the notifications to the authors
            case 'notifyAuthor':

                // Shows the menu of the notifications
                await notifyAuthorMenu();

                // Exits the switch
                break;

            // If the user wants to configure the predefined reasons to reject the suggestions
            case 'rejectTemplates':

                // Shows the menu of the reasons
                await rejectTemplatesMenu();

                // Exits the switch
                break;

            // If the user wants to change which suggestions are deleted when their author is banned
            case 'removeOnBan': {

                // Asks for the option
                const option = await select({
                    message: `${locale.prompts.selectRemoveOnBan}:`,
                    choices: Object.keys(locale.removeOnBanOptions).map(value => ({ name: locale.removeOnBanOptions[value], value: value })),
                    default: suggestionsConfig.removeOnBan
                });

                // Stores it
                await client.functions.db.setConfig('suggestions.removeOnBan', option);

                // Exits the switch
                break;
            };

            // If the user wants to enable or disable the commands of the module
            case 'setCommands':

                // Shows the menu of the commands
                await commandsMenu();

                // Exits the switch
                break;
        };
    };
};

// Submenu to configure the members and roles that can resolve the suggestions ("managers") or moderate them ("moderators")
async function allowedMenu(settingName) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current members and roles
        const managers = [...(await client.functions.db.getConfig(`suggestions.${settingName}`) || [])];

        // Shows the explanation header
        console.log(`${settingName === 'managers' ? '✅' : '🛡️ '} ${locale.prompts[`${settingName}Header`]}.\n`);

        // Shows that the list is empty (so the permission is used), if so
        if (managers.length === 0) console.log(`  ${locale.prompts.managersEmpty}\n`);
        else {

            // Shows each manager
            for (const managerId of managers) console.log(`  • ${await getManagerText(managerId)}`);

            // Leaves a blank line
            console.log();
        };

        // Generates the choices to add a member or a role
        const choices = [
            { name: `➕ ${locale.prompts.addMember}`, value: 'addMember' },
            { name: `➕ ${locale.prompts.addRole}`, value: 'addRole' }
        ];

        // Adds the choice to remove a manager, if there is any
        if (managers.length > 0) choices.push({ name: `➖ ${locale.prompts.removeManager}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the suggestions menu
        if (action === 'return') return;

        // If the user wants to add a member or a role
        if (action === 'addMember' || action === 'addRole') {

            // Asks for the member or the role
            const managerId = action === 'addMember' ? await selectMember() : await selectRole();

            // Adds it, if one was selected and it was not already on the list
            if (managerId && !managers.includes(managerId)) await client.functions.db.setConfig(`suggestions.${settingName}`, [...managers, managerId]);

        // If the user wants to remove a manager
        } else {

            // Declares the choices of the current managers
            const managerChoices = [];

            // Adds a choice for each manager
            for (const managerId of managers) managerChoices.push({ name: `${await getManagerText(managerId)} - ${managerId}`, value: managerId });

            // Asks for the manager to remove
            const managerId = await select({
                message: `${locale.prompts.selectManagerToRemove}:`,
                choices: [...managerChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (managerId !== 'return') await client.functions.db.setConfig(`suggestions.${settingName}`, managers.filter(otherManagerId => otherManagerId !== managerId));
        };
    };
};

// Submenu to configure the limits to create suggestions
async function limitsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current limits
        const limits = await client.functions.db.getConfig('suggestions.limits');

        // Function to get the text of a time limit in a unit (or disabled, if it is 0)
        const timeText = async (milliseconds, unit, unitMilliseconds) => milliseconds > 0 ? await client.functions.utils.parseLocale(locale.prompts[unit], { count: Math.round(milliseconds / unitMilliseconds) }) : client.locale.status.disabled;

        // Shows the explanation header
        console.log(`📏 ${locale.prompts.limitsHeader}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: `🔡 ${locale.choices.minLength}: ${limits.minLength}`, value: 'minLength' },
                { name: `🔠 ${locale.choices.maxLength}: ${limits.maxLength}`, value: 'maxLength' },
                { name: `⏱️  ${locale.choices.cooldown}: ${await timeText(limits.cooldown, 'minutesText', 60000)}`, value: 'cooldown' },
                { name: `📥 ${locale.choices.maxPending}: ${limits.maxPending > 0 ? limits.maxPending : client.locale.status.disabled}`, value: 'maxPending' },
                { name: `🕰️  ${locale.choices.minMemberAge}: ${await timeText(limits.minMemberAge, 'hoursText', 3600000)}`, value: 'minMemberAge' },
                { name: `🆕 ${locale.choices.minAccountAge}: ${await timeText(limits.minAccountAge, 'daysText', 86400000)}`, value: 'minAccountAge' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return, returns to the suggestions menu
            case 'return':

                // Returns to the suggestions menu
                return;

            // If the user wants to change the minimum length (which can not be greater than the maximum)
            case 'minLength':

                // Asks for it and stores it
                await client.functions.db.setConfig('suggestions.limits.minLength', await askNumber(locale.prompts.enterMinLength, limits.minLength, 1, limits.maxLength));

                // Exits the switch
                break;

            // If the user wants to change the maximum length (which can not be less than the minimum, nor greater than the limit of the forms of Discord)
            case 'maxLength':

                // Asks for it and stores it
                await client.functions.db.setConfig('suggestions.limits.maxLength', await askNumber(locale.prompts.enterMaxLength, limits.maxLength, limits.minLength, 2000));

                // Exits the switch
                break;

            // If the user wants to change the time between the suggestions of the same member
            case 'cooldown':

                // Asks for it in minutes, and stores it in milliseconds
                await client.functions.db.setConfig('suggestions.limits.cooldown', await askNumber(locale.prompts.enterCooldown, limits.cooldown / 60000, 0) * 60000);

                // Exits the switch
                break;

            // If the user wants to change the maximum of pending suggestions of the same member
            case 'maxPending':

                // Asks for it and stores it
                await client.functions.db.setConfig('suggestions.limits.maxPending', await askNumber(locale.prompts.enterMaxPending, limits.maxPending, 0));

                // Exits the switch
                break;

            // If the user wants to change the minimum time in the server
            case 'minMemberAge':

                // Asks for it in hours, and stores it in milliseconds
                await client.functions.db.setConfig('suggestions.limits.minMemberAge', await askNumber(locale.prompts.enterMinMemberAge, Math.round(limits.minMemberAge / 3600000), 0) * 3600000);

                // Exits the switch
                break;

            // If the user wants to change the minimum age of the account
            case 'minAccountAge':

                // Asks for it in days, and stores it in milliseconds
                await client.functions.db.setConfig('suggestions.limits.minAccountAge', await askNumber(locale.prompts.enterMinAccountAge, Math.round(limits.minAccountAge / 86400000), 0) * 86400000);

                // Exits the switch
                break;
        };
    };
};

// Submenu to configure which changes of status are notified to the authors
async function notifyAuthorMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current settings
        const notifyAuthor = await client.functions.db.getConfig('suggestions.notifyAuthor');

        // Shows the explanation header
        console.log(`📨 ${locale.prompts.notifyAuthorHeader}.\n`);

        // Shows the select menu, with a choice to switch each notification
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                ...NOTIFIED_STATUSES.map(status => ({ name: `${locale.notifiedStatuses[status]}: ${getStatusText(notifyAuthor[status])}`, value: status })),
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // If the user wants to return, returns to the suggestions menu
        if (action === 'return') return;

        // Switches the notification
        await client.functions.db.setConfig(`suggestions.notifyAuthor.${action}`, !notifyAuthor[action]);
    };
};

// Submenu to configure the predefined reasons to reject the suggestions
async function rejectTemplatesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current reasons
        const templates = [...(await client.functions.db.getConfig('suggestions.rejectTemplates') || [])];

        // Shows the explanation header
        console.log(`📝 ${locale.prompts.rejectTemplatesHeader}.\n`);

        // Shows the current reasons, or that there are none
        console.log(templates.length > 0 ? templates.map(template => `  • ${template}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Declares the choices
        const choices = [];

        // Adds the choice to add a reason, if there are less than 24 (the limit of the selectors of Discord, leaving room for another reason)
        if (templates.length < 24) choices.push({ name: `➕ ${locale.prompts.addReason}`, value: 'add' });

        // Adds the choice to remove a reason, if there is any
        if (templates.length > 0) choices.push({ name: `➖ ${locale.prompts.removeReason}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the suggestions menu
        if (action === 'return') return;

        // If the user wants to add a reason (up to 100 characters, the limit of the selectors of Discord)
        if (action === 'add') {

            // Asks for the reason
            const template = (await input({
                message: `${locale.prompts.enterReason}:`,
                validate: value => value.trim().length === 0 ? getSharedLocale().emptyValue : value.trim().length > 100 ? locale.prompts.reasonTooLong : true
            })).trim();

            // Adds it, if there is not another one with the same text
            if (!templates.some(otherTemplate => otherTemplate.toLowerCase() === template.toLowerCase())) await client.functions.db.setConfig('suggestions.rejectTemplates', [...templates, template]);

        // If the user wants to remove a reason
        } else {

            // Asks for the reason to remove
            const index = await select({
                message: `${locale.prompts.selectReasonToRemove}:`,
                choices: [...templates.map((template, index) => ({ name: template, value: index })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (index !== 'return') await client.functions.db.setConfig('suggestions.rejectTemplates', templates.filter((template, otherIndex) => otherIndex !== index));
        };
    };
};

// Submenu to enable or disable the commands of the module
async function commandsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the settings of the commands
        const commandsConfig = await client.functions.db.getConfig('commands');

        // Shows the explanation header
        console.log(`⌨️  ${locale.prompts.commandsHeader}.\n`);

        // Declares the choices
        const choices = [];

        // For each type of command of the module
        for (const [commandType, commandNames] of Object.entries(MODULE_COMMANDS)) {

            // For each command of that type
            for (const commandName of commandNames) {

                // Stores its name in the current language (with a slash, if it is a chat command)
                const localizedName = `${commandType === 'chatCommands' ? '/' : ''}${client.locale.handlers.commands[commandType][commandName].appData.name}`;

                // Adds the choice to switch it
                choices.push({ name: `${localizedName} [${getStatusText(commandsConfig[commandType][commandName].enabled)}]`, value: `${commandType}:${commandName}` });
            };
        };

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the suggestions menu
        if (action === 'return') return;

        // Stores the type and the name of the command
        const [commandType, commandName] = action.split(':');

        // Enables or disables it (in the database and in the loaded commands)
        await setCommandStatus(commandType, commandName, !commandsConfig[commandType][commandName].enabled);
    };
};
