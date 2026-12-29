// Imports the necessary libraries
import { select } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, getStatusText, getRoleText, getMemberText, getChannelText, selectRole, selectMember, selectChannel, askNumber, setCommandStatus } from '../shared/utils.js';    // Shared functions of the menus

// Stores the commands of the module, by their type
const MODULE_COMMANDS = { chatCommands: ['giveaway', 'giveaways'], messageCommands: ['manageGiveaway'] };

// Stores the maximum amount of members and roles mentioned, and of members notified by private message, to deliver the prizes (the same as the selectors of the giveaways allow)
const MAX_DELIVERY_ENTRIES = 10;

// Stores the default values that are asked, with their unit (in milliseconds, or none) and the minimum value
const DEFAULT_VALUES = [
    { key: 'duration', emoji: '⏳', unit: 3600000, minimum: 1 },
    { key: 'winnersCount', emoji: '🏆', unit: 1, minimum: 1, maximum: 20 },
    { key: 'claimTime', emoji: '🎁', unit: 3600000, minimum: 0, maximum: 720 },
    { key: 'memberAge', emoji: '🕰️ ', unit: 86400000, minimum: 0 },
    { key: 'accountAge', emoji: '🆕', unit: 86400000, minimum: 0 },
    { key: 'messages', emoji: '💬', unit: 1, minimum: 0 },
    { key: 'voiceTime', emoji: '🎙️ ', unit: 3600000, minimum: 0 },
    { key: 'activityDays', emoji: '🗓️ ', unit: 1, minimum: 1, maximum: 90 },
    { key: 'level', emoji: '⭐', unit: 1, minimum: 0 },
    { key: 'warnDays', emoji: '⚠️ ', unit: 1, minimum: 0, maximum: 365 }
];

// Function to get the translations of the giveaways menu
function getLocale() {

    // Returns the translations of the menu
    return client.locale.lib.menus.configure.submenus.giveaways;
};

// Function to get the text that shows a member or a role (that can manage the giveaways, or that is in the blacklist)
async function getManagerText(managerId) {

    // If it is a role, returns its name
    if (client.baseGuild.roles.cache.has(managerId)) return `👥 ${getRoleText(managerId)}`;

    // Otherwise, returns the name of the member (or its ID, if it is not found)
    return `👤 ${await getMemberText(managerId)}`;
};

// Menu to configure the giveaways
export default async function giveawaysMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores whether the module is enabled
        const isModuleEnabled = await client.functions.db.getConfig('system.modules.giveaways');

        // Stores the current settings
        const giveawaysConfig = await client.functions.db.getConfig('giveaways');

        // Shows the explanation header
        console.log(`🎉 ${locale.headerMessage}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: isModuleEnabled ? `🔴 ${locale.choices.disable}` : `🟢 ${locale.choices.enable}`, value: 'toggle' },
                { name: `🛡️  ${locale.choices.managers} (${giveawaysConfig.managers.length})`, value: 'managers' },
                { name: `🚫 ${locale.choices.blacklist} (${(giveawaysConfig.blacklist.users || []).length + (giveawaysConfig.blacklist.roles || []).length})`, value: 'blacklist' },
                { name: `📏 ${locale.choices.defaults}`, value: 'defaults' },
                { name: `📬 ${locale.choices.delivery}`, value: 'delivery' },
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
            case 'toggle':

                // Changes the status of the module
                await client.functions.db.setConfig('system.modules.giveaways', !isModuleEnabled);

                // Exits the switch
                break;

            // If the user wants to configure the members and roles that can manage the giveaways
            case 'managers':

                // Shows the menu of the managers
                await managersMenu();

                // Exits the switch
                break;

            // If the user wants to configure the members and roles that can not take part
            case 'blacklist':

                // Shows the menu of the blacklist
                await blacklistMenu();

                // Exits the switch
                break;

            // If the user wants to configure the default values
            case 'defaults':

                // Shows the menu of the default values
                await defaultsMenu();

                // Exits the switch
                break;

            // If the user wants to configure who is notified to deliver the prizes
            case 'delivery':

                // Shows the menu of the delivery
                await deliveryMenu();

                // Exits the switch
                break;

            // If the user wants to enable or disable the commands of the module
            case 'setCommands':

                // Shows the menu of the commands
                await commandsMenu();

                // Exits the switch
                break;
        };
    };
};

// Submenu to configure the members and roles that can manage the giveaways
async function managersMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current members and roles
        const managers = [...(await client.functions.db.getConfig('giveaways.managers') || [])];

        // Shows the explanation header
        console.log(`🛡️  ${locale.prompts.managersHeader}.\n`);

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

        // If the user wants to return, returns to the giveaways menu
        if (action === 'return') return;

        // If the user wants to add a member or a role
        if (action === 'addMember' || action === 'addRole') {

            // Asks for the member or the role
            const managerId = action === 'addMember' ? await selectMember() : await selectRole();

            // Adds it, if one was selected and it was not already on the list
            if (managerId && !managers.includes(managerId)) await client.functions.db.setConfig('giveaways.managers', [...managers, managerId]);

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
            if (managerId !== 'return') await client.functions.db.setConfig('giveaways.managers', managers.filter(otherManagerId => otherManagerId !== managerId));
        };
    };
};

// Submenu to configure the members and roles that can not take part in any giveaway
async function blacklistMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current members and roles
        const blacklist = await client.functions.db.getConfig('giveaways.blacklist') || {};

        // Stores the members and the roles
        const users = [...(blacklist.users || [])], roles = [...(blacklist.roles || [])];

        // Shows the explanation header
        console.log(`🚫 ${locale.prompts.blacklistHeader}.\n`);

        // Shows that the list is empty, if so
        if (users.length + roles.length === 0) console.log(`  ${locale.prompts.blacklistEmpty}\n`);
        else {

            // Shows each member and role
            for (const entryId of [...users, ...roles]) console.log(`  • ${await getManagerText(entryId)}`);

            // Leaves a blank line
            console.log();
        };

        // Generates the choices to add a member or a role, and to remove one if there is any
        const choices = [
            { name: `➕ ${locale.prompts.addMember}`, value: 'addMember' },
            { name: `➕ ${locale.prompts.addRole}`, value: 'addRole' },
            ...(users.length + roles.length > 0 ? [{ name: `➖ ${locale.prompts.removeManager}`, value: 'remove' }] : []),
            { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
        ];

        // Shows the select menu
        const action = await select({ message: `${getSharedLocale().promptMessage}:`, choices: choices });

        // If the user wants to return, returns to the giveaways menu
        if (action === 'return') return;

        // If the user wants to add a member or a role
        if (action === 'addMember' || action === 'addRole') {

            // Stores the list to which it is added
            const [key, list] = action === 'addMember' ? ['users', users] : ['roles', roles];

            // Asks for the member or the role
            const entryId = action === 'addMember' ? await selectMember() : await selectRole();

            // Skips it if none was selected or it was already on the list
            if (!entryId || list.includes(entryId)) continue;

            // Adds it
            await client.functions.db.setConfig(`giveaways.blacklist.${key}`, [...list, entryId]);

            // Removes it from the running giveaways (without stopping the menu if it fails)
            await client.functions.giveaways.recheckParticipants().catch(error => logger.error(error.stack));

        // If the user wants to remove a member or a role
        } else {

            // Declares the choices of the current members and roles
            const entryChoices = [];

            // Adds a choice for each member and role
            for (const entryId of [...users, ...roles]) entryChoices.push({ name: `${await getManagerText(entryId)} - ${entryId}`, value: entryId });

            // Asks for the one to remove
            const entryId = await select({ message: `${locale.prompts.selectManagerToRemove}:`, choices: [...entryChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }] });

            // Skips it if none was selected
            if (entryId === 'return') continue;

            // Removes it from its list
            await client.functions.db.setConfig(`giveaways.blacklist.${users.includes(entryId) ? 'users' : 'roles'}`, (users.includes(entryId) ? users : roles).filter(otherId => otherId !== entryId));
        };
    };
};

// Submenu to configure the default values of the new giveaways
async function defaultsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current default values
        const defaults = await client.functions.db.getConfig('giveaways.defaults');

        // Shows the explanation header
        console.log(`📏 ${locale.prompts.defaultsHeader}.\n`);

        // Shows the select menu, with a choice for each value (in its unit, or disabled if it is 0), and the way to announce the winners
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                ...DEFAULT_VALUES.map(value => ({ name: `${value.emoji} ${locale.defaults[value.key]}: ${defaults[value.key] > 0 ? Math.round(defaults[value.key] / value.unit) : client.locale.status.disabled}`, value: value.key })),
                { name: `📣 ${locale.defaults.announceMode}: ${locale.announceModeOptions[defaults.announceMode]}`, value: 'announceMode' },
                { name: `📅 ${locale.defaults.createEvent}: ${getStatusText(defaults.createEvent)}`, value: 'createEvent' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // If the user wants to return, returns to the giveaways menu
        if (action === 'return') return;

        // If the user wants to change whether a scheduled event of the server is shown
        if (action === 'createEvent') {

            // Switches it
            await client.functions.db.setConfig('giveaways.defaults.createEvent', !defaults.createEvent);

            // Shows the menu again
            continue;
        };

        // If the user wants to change the way to announce the winners
        if (action === 'announceMode') {

            // Asks for it and stores it
            await client.functions.db.setConfig('giveaways.defaults.announceMode', await select({
                message: `${locale.prompts.selectAnnounceMode}:`,
                choices: Object.keys(locale.announceModeOptions).map(value => ({ name: locale.announceModeOptions[value], value: value })),
                default: defaults.announceMode
            }));

            // Shows the menu again
            continue;
        };

        // Stores the chosen value
        const value = DEFAULT_VALUES.find(defaultValue => defaultValue.key === action);

        // Asks for it in its unit, and stores it (in milliseconds, if it is a time)
        await client.functions.db.setConfig(`giveaways.defaults.${action}`, await askNumber(locale.prompts.enterDefaults[action], Math.round(defaults[action] / value.unit), value.minimum, value.maximum) * value.unit);
    };
};

// Submenu to configure who is notified by default to deliver the prizes (the channel, the members and roles mentioned in it, and the members notified by private message)
async function deliveryMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current settings
        const delivery = await client.functions.db.getConfig('giveaways.delivery') || {};

        // Stores the mentioned members and roles, and the members notified by private message
        const mentions = [...(delivery.mentions || [])], dmUserIds = [...(delivery.dmUserIds || [])];

        // Shows the explanation header
        console.log(`📬 ${locale.prompts.deliveryHeader}.\n`);

        // Shows the channel
        console.log(`📢 ${locale.prompts.deliveryChannel}: ${getChannelText(delivery.channelId)}`);

        // Shows the mentioned members and roles
        console.log(`🔔 ${locale.prompts.deliveryMentions}: ${mentions.length > 0 ? (await Promise.all(mentions.map(getManagerText))).join(', ') : getSharedLocale().none}`);

        // Shows the members notified by private message
        console.log(`✉️  ${locale.prompts.deliveryDms}: ${dmUserIds.length > 0 ? (await Promise.all(dmUserIds.map(async userId => `👤 ${await getMemberText(userId)}`))).join(', ') : getSharedLocale().none}\n`);

        // Generates the choices (the ones to add only if the lists are not full, and the ones to remove only if there is something to remove)
        const choices = [
            { name: `📢 ${locale.prompts.setDeliveryChannel}`, value: 'setChannel' },
            ...(delivery.channelId ? [{ name: `🗑️  ${locale.prompts.removeDeliveryChannel}`, value: 'removeChannel' }] : []),
            ...(mentions.length < MAX_DELIVERY_ENTRIES ? [{ name: `➕ ${locale.prompts.addMentionMember}`, value: 'addMentionMember' }, { name: `➕ ${locale.prompts.addMentionRole}`, value: 'addMentionRole' }] : []),
            ...(mentions.length > 0 ? [{ name: `➖ ${locale.prompts.removeMention}`, value: 'removeMention' }] : []),
            ...(dmUserIds.length < MAX_DELIVERY_ENTRIES ? [{ name: `➕ ${locale.prompts.addDm}`, value: 'addDm' }] : []),
            ...(dmUserIds.length > 0 ? [{ name: `➖ ${locale.prompts.removeDm}`, value: 'removeDm' }] : []),
            { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
        ];

        // Shows the select menu
        const action = await select({ message: `${getSharedLocale().promptMessage}:`, choices: choices });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return, returns to the giveaways menu
            case 'return':

                // Returns to the giveaways menu
                return;

            // If the user wants to change the channel
            case 'setChannel': {

                // Asks for the channel
                const channelId = await selectChannel([discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement]);

                // Stores it, if one was chosen
                if (channelId) await client.functions.db.setConfig('giveaways.delivery.channelId', channelId);

                // Exits the switch
                break;
            };

            // If the user wants to remove the channel
            case 'removeChannel':

                // Removes it
                await client.functions.db.setConfig('giveaways.delivery.channelId', '');

                // Exits the switch
                break;

            // If the user wants to mention a member or a role
            case 'addMentionMember':
            case 'addMentionRole': {

                // Asks for the member or the role
                const mentionId = action === 'addMentionMember' ? await selectMember() : await selectRole();

                // Adds it, if one was chosen and it was not already on the list
                if (mentionId && !mentions.includes(mentionId)) await client.functions.db.setConfig('giveaways.delivery.mentions', [...mentions, mentionId]);

                // Exits the switch
                break;
            };

            // If the user wants to notify a member by private message
            case 'addDm': {

                // Asks for the member
                const userId = await selectMember();

                // Adds it, if one was chosen and it was not already on the list
                if (userId && !dmUserIds.includes(userId)) await client.functions.db.setConfig('giveaways.delivery.dmUserIds', [...dmUserIds, userId]);

                // Exits the switch
                break;
            };

            // If the user wants to stop mentioning a member or a role, or notifying a member by private message
            case 'removeMention':
            case 'removeDm': {

                // Stores the list from which it is removed
                const list = action === 'removeMention' ? mentions : dmUserIds;

                // Declares the choices of the list
                const listChoices = [];

                // Adds a choice for each member or role of the list
                for (const entryId of list) listChoices.push({ name: `${await getManagerText(entryId)} - ${entryId}`, value: entryId });

                // Asks for the one to remove
                const entryId = await select({ message: `${locale.prompts.selectToRemove}:`, choices: [...listChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }] });

                // Removes it, if one was chosen
                if (entryId !== 'return') await client.functions.db.setConfig(`giveaways.delivery.${action === 'removeMention' ? 'mentions' : 'dmUserIds'}`, list.filter(otherId => otherId !== entryId));

                // Exits the switch
                break;
            };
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

        // If the user wants to return, returns to the giveaways menu
        if (action === 'return') return;

        // Stores the type and the name of the command
        const [commandType, commandName] = action.split(':');

        // Enables or disables it (in the database and in the loaded commands)
        await setCommandStatus(commandType, commandName, !commandsConfig[commandType][commandName].enabled);
    };
};
