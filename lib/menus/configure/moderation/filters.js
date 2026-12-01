// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';
import { getSharedLocale, clearConsole, getStatusText, getChannelText, getRoleText, getMemberText, selectChannel, selectRole, selectMember, askNumber } from '../../shared/utils.js';

// Stores the filters of the automatic moderation, in the order they are shown, with their emoji and their own settings
const filterTypes = {
    flood: { emoji: '🌊', settings: ['triggerLimit', 'maxTimeBetween'] },
    crossPost: { emoji: '🔁', settings: ['triggerLimit', 'filterFiles'] },
    bannedWords: { emoji: '🤬', settings: ['bannedWordsList'] },
    invites: { emoji: '📨', settings: ['onDM'] },
    uppercase: { emoji: '🔠', settings: ['percentage', 'minimumLength'] },
    links: { emoji: '🔗', settings: [] },
    massEmojis: { emoji: '😀', settings: ['quantity'] },
    massMentions: { emoji: '📣', settings: ['quantity'] },
    massSpoilers: { emoji: '🙈', settings: ['quantity'] },
    repeatedText: { emoji: '🔂', settings: ['maxRepetitions'] }
};

// Stores the actions that the filters can apply (1 deletes the message, 2 warns the member and 3 does both)
const actionTypes = [1, 2, 3];

// Stores the types of channels where the filters can be skipped (the ones where messages can be sent)
const exceptionChannelTypes = [discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement, discord.ChannelType.GuildVoice, discord.ChannelType.GuildStageVoice];

// Stores the limits of the size of the history of messages of each member (the flood and the cross-posting filters need one more message than their limit)
const minHistorySize = 5;
const maxHistorySize = 100;
const maxTriggerLimit = 20;

// Function to get the translations of the filters menu
function getLocale() {
    return client.locale.lib.menus.configure.submenus.moderation.filtersMenu;
};

// Function to get the text that shows how many filters are enabled (used by the moderation menu)
export async function getFiltersSummary() {
    const filters = await client.functions.db.getConfig('moderation.filters');
    const enabled = Object.keys(filterTypes).filter(filterName => filters[filterName] && filters[filterName].status).length;
    return await client.functions.utils.parseLocale(getLocale().enabledCount, { enabled: enabled, total: Object.keys(filterTypes).length });
};

// Submenu to choose a filter of the automatic moderation
export default async function filtersMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current settings
        const locale = getLocale();
        const filters = await client.functions.db.getConfig('moderation.filters');
        const automodEnabled = await client.functions.db.getConfig('moderation.automodEnabled');
        const attachFilteredMessages = await client.functions.db.getConfig('moderation.attachFilteredMessages');
        const messageHistorySize = await client.functions.db.getConfig('moderation.messageHistorySize');

        // Shows the explanation header, and a warning if the automatic moderation is disabled
        console.log(`🛡️  ${locale.headerMessage}.\n`);
        if (!automodEnabled) console.log(`⚠️  ${locale.automodDisabledWarning}.\n`);

        // Shows the select menu, with the filters and their status, and the settings shared by the filters
        const choice = await select({
            message: `${locale.selectFilter}:`,
            choices: [
                ...Object.entries(filterTypes).map(([name, filterType]) => ({ name: `${filterType.emoji} ${locale.names[name]} [${getStatusText(filters[name].status)}]`, value: name })),
                { name: `📎 ${locale.general.attachFilteredMessages}: ${getStatusText(attachFilteredMessages)}`, value: 'attachFilteredMessages' },
                { name: `🗂️  ${locale.general.messageHistorySize}: ${messageHistorySize}`, value: 'messageHistorySize' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ],
            pageSize: Object.keys(filterTypes).length + 3
        });

        // Depending on the choice
        switch (choice) {

            // If the user wants to return, returns to the moderation menu
            case 'return': {
                const moderationMenu = await import('../moderation.js');
                return await moderationMenu.default();
            };

            // If the user wants to enable or disable the attachment of the filtered messages to the warnings record
            case 'attachFilteredMessages':
                await client.functions.db.setConfig('moderation.attachFilteredMessages', !attachFilteredMessages);
                break;

            // If the user wants to change the size of the history, which must keep at least one more message than the limits of the flood and the cross-posting filters
            case 'messageHistorySize': {
                const minimum = Math.max(minHistorySize, filters.flood.triggerLimit + 1, filters.crossPost.triggerLimit + 1);
                await client.functions.db.setConfig('moderation.messageHistorySize', await askNumber(locale.prompts.enterMessageHistorySize, messageHistorySize, minimum, maxHistorySize));
                break;
            };

            // Otherwise, shows the menu of the chosen filter
            default:
                await filterMenu(choice);
        };
    };
};

// Function to get the text of the value of a setting of a filter
async function getSettingText(filterName, setting, filterConfig) {

    // Stores the translations
    const locale = getLocale();

    // Depending on the setting
    switch (setting) {
        case 'filterFiles':
        case 'onDM':
            return getStatusText(filterConfig[setting]);
        case 'maxTimeBetween':
            return await client.functions.utils.parseLocale(locale.units.seconds, { seconds: filterConfig.maxTimeBetween / 1000 });
        case 'percentage':
            return `${filterConfig.percentage} %`;
        case 'minimumLength':
            return await client.functions.utils.parseLocale(locale.units.characters, { count: filterConfig.minimumLength });
        case 'bannedWordsList':
            return (await client.functions.db.getConfig('moderation.bannedWords') || []).length.toString();
        default:
            return filterConfig[setting].toString();
    };
};

// Submenu to configure a filter of the automatic moderation
async function filterMenu(filterName) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations, the type of the filter and its current settings
        const locale = getLocale();
        const filterType = filterTypes[filterName];
        const filterConfig = await client.functions.db.getConfig(`moderation.filters.${filterName}`);
        const configPath = `moderation.filters.${filterName}`;

        // Shows the name of the filter, what it detects and its status
        console.log(`${filterType.emoji} ${locale.names[filterName]}: ${locale.descriptions[filterName]}.\n`);
        console.log(`${locale.status}: ${getStatusText(filterConfig.status)}\n`);

        // Generates the choices, with the common settings and the own ones of the filter
        const choices = [
            { name: filterConfig.status ? `🔴 ${locale.choices.disable}` : `🟢 ${locale.choices.enable}`, value: 'status' },
            { name: `⚡ ${locale.choices.action}: ${locale.actions[filterConfig.action]}`, value: 'action' },
            { name: `📝 ${locale.choices.reason}: ${client.functions.utils.truncate(filterConfig.reason, 60)}`, value: 'reason' }
        ];
        for (const setting of filterType.settings) choices.push({ name: `⚙️  ${locale.settings[filterName === 'flood' && setting === 'triggerLimit' ? 'floodTriggerLimit' : setting]}: ${await getSettingText(filterName, setting, filterConfig)}`, value: setting });
        choices.push({ name: `🙈 ${locale.choices.exceptions} (${filterConfig.bypassIds.length})`, value: 'exceptions' });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices,
            pageSize: choices.length
        });

        // Depending on the chosen setting
        switch (setting) {

            // If the user wants to return, returns to the list of filters
            case 'return':
                return;

            // If the user wants to enable or disable the filter, or one of its options
            case 'status':
            case 'filterFiles':
            case 'onDM':
                await client.functions.db.setConfig(`${configPath}.${setting}`, !filterConfig[setting]);
                break;

            // If the user wants to change the action
            case 'action': {
                const action = await select({
                    message: `${locale.prompts.selectAction}:`,
                    choices: [...actionTypes.map(actionType => ({ name: locale.actions[actionType], value: actionType })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }],
                    default: filterConfig.action
                });
                if (action !== 'return') await client.functions.db.setConfig(`${configPath}.action`, action);
                break;
            };

            // If the user wants to change the reason (or restore the default one, if nothing is written)
            case 'reason': {
                const reason = (await input({ message: `${locale.prompts.enterReason}:`, default: filterConfig.reason })).trim();
                await client.functions.db.setConfig(`${configPath}.reason`, reason.length > 0 ? reason.slice(0, 512) : client.locale.models.config.automodFilters[filterName].reason);
                break;
            };

            // If the user wants to change the messages in a row of the flood, or the repetitions of the cross-posting (the history of messages must keep at least one more)
            case 'triggerLimit': {
                const maximum = Math.min(maxTriggerLimit, await client.functions.db.getConfig('moderation.messageHistorySize') - 1);
                await client.functions.db.setConfig(`${configPath}.triggerLimit`, await askNumber(filterName === 'flood' ? locale.prompts.enterFloodTriggerLimit : locale.prompts.enterCrossPostTriggerLimit, Math.min(filterConfig.triggerLimit, maximum), filterName === 'flood' ? 2 : 1, maximum));
                break;
            };

            // If the user wants to change the maximum time between the messages of the flood
            case 'maxTimeBetween':
                await client.functions.db.setConfig(`${configPath}.maxTimeBetween`, await askNumber(locale.prompts.enterMaxTimeBetween, filterConfig.maxTimeBetween / 1000, 1, 60) * 1000);
                break;

            // If the user wants to change the percentage of capital letters
            case 'percentage':
                await client.functions.db.setConfig(`${configPath}.percentage`, await askNumber(locale.prompts.enterPercentage, filterConfig.percentage, 1, 100));
                break;

            // If the user wants to change the minimum length of the messages to check
            case 'minimumLength':
                await client.functions.db.setConfig(`${configPath}.minimumLength`, await askNumber(locale.prompts.enterMinimumLength, filterConfig.minimumLength, 1, 4000));
                break;

            // If the user wants to change the maximum quantity of emojis, mentions or spoilers
            case 'quantity':
                await client.functions.db.setConfig(`${configPath}.quantity`, await askNumber(locale.prompts.enterQuantity, filterConfig.quantity, 1, 200));
                break;

            // If the user wants to change the maximum repetitions of a text
            case 'maxRepetitions':
                await client.functions.db.setConfig(`${configPath}.maxRepetitions`, await askNumber(locale.prompts.enterMaxRepetitions, filterConfig.maxRepetitions, 1, 50));
                break;

            // If the user wants to configure the banned words
            case 'bannedWordsList':
                await bannedWordsMenu();
                break;

            // If the user wants to configure the exceptions
            case 'exceptions':
                await exceptionsMenu(filterName);
                break;
        };
    };
};

// Function to get the text of an exception of a filter, which can be a channel, a role or a member
async function getExceptionText(exceptionId) {

    // If it is a channel or a role, returns its name
    if (client.baseGuild.channels.cache.has(exceptionId)) return `💬 ${getChannelText(exceptionId)}`;
    if (client.baseGuild.roles.cache.has(exceptionId)) return `👥 ${getRoleText(exceptionId)}`;

    // Otherwise, returns the name of the member (or its ID, if it is not found)
    return `👤 ${await getMemberText(exceptionId)}`;
};

// Submenu to configure the channels, roles and members that a filter does not affect
async function exceptionsMenu(filterName) {

    // Stores the path of the exceptions in the configuration
    const configPath = `moderation.filters.${filterName}.bypassIds`;

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current exceptions
        const locale = getLocale();
        const exceptions = [...(await client.functions.db.getConfig(configPath) || [])];

        // Shows the explanation header and the current exceptions
        console.log(`🙈 ${await client.functions.utils.parseLocale(locale.prompts.exceptionsHeader, { filter: locale.names[filterName] })}.\n`);
        if (exceptions.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else {
            for (const exceptionId of exceptions) console.log(`  • ${await getExceptionText(exceptionId)}`);
            console.log();
        };

        // Generates the choices
        const choices = [
            { name: `➕ ${locale.prompts.addChannel}`, value: 'addChannel' },
            { name: `➕ ${locale.prompts.addRole}`, value: 'addRole' },
            { name: `➕ ${locale.prompts.addMember}`, value: 'addMember' }
        ];
        if (exceptions.length > 0) choices.push({ name: `➖ ${locale.prompts.removeException}`, value: 'remove' });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the menu of the filter
        if (action === 'return') return;

        // If the user wants to remove an exception
        if (action === 'remove') {

            // Generates the choices with the current exceptions
            const exceptionChoices = [];
            for (const exceptionId of exceptions) exceptionChoices.push({ name: `${await getExceptionText(exceptionId)} - ${exceptionId}`, value: exceptionId });

            // Asks for the exception to remove, and removes it if one was selected
            const exceptionId = await select({
                message: `${locale.prompts.selectExceptionToRemove}:`,
                choices: [...exceptionChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });
            if (exceptionId !== 'return') await client.functions.db.setConfig(configPath, exceptions.filter(otherExceptionId => otherExceptionId !== exceptionId));
            continue;
        };

        // Asks for the channel, role or member, and adds it if one was selected and it was not already on the list
        const exceptionId = action === 'addChannel' ? await selectChannel(exceptionChannelTypes) : action === 'addRole' ? await selectRole() : await selectMember();
        if (exceptionId && !exceptions.includes(exceptionId)) await client.functions.db.setConfig(configPath, [...exceptions, exceptionId]);
    };
};

// Submenu to configure the banned words
async function bannedWordsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current words
        const locale = getLocale();
        const bannedWords = [...(await client.functions.db.getConfig('moderation.bannedWords') || [])];

        // Shows the explanation header and the current words
        console.log(`🤬 ${locale.prompts.bannedWordsHeader}.\n`);
        console.log(bannedWords.length > 0 ? bannedWords.map(word => `  • ${word}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Generates the choices
        const choices = [{ name: `➕ ${locale.prompts.addWord}`, value: 'add' }];
        if (bannedWords.length > 0) choices.push({ name: `➖ ${locale.prompts.removeWord}`, value: 'remove' });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the menu of the filter
        if (action === 'return') return;

        // If the user wants to add a word
        if (action === 'add') {

            // Asks for the word (the filter compares them in lowercase, so it is stored that way), and adds it if it was not already on the list
            const word = (await input({
                message: `${locale.prompts.enterWord}:`,
                validate: value => value.trim().length > 0 ? true : getSharedLocale().emptyValue
            })).trim().toLowerCase();
            if (!bannedWords.includes(word)) await client.functions.db.setConfig('moderation.bannedWords', [...bannedWords, word]);

        // If the user wants to remove a word
        } else {

            // Asks for the word to remove, and removes it if one was selected
            const word = await select({
                message: `${locale.prompts.selectWordToRemove}:`,
                choices: [...bannedWords.map(word => ({ name: word, value: word })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });
            if (word !== 'return') await client.functions.db.setConfig('moderation.bannedWords', bannedWords.filter(otherWord => otherWord !== word));
        };
    };
};
