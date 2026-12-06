// Imports the necessary libraries
import { select } from '@inquirer/prompts';
import { getSharedLocale, clearConsole, getStatusText, getRoleText, getMemberText, selectRole, selectMember, askNumber, setCommandStatus } from './utils.js';

// Stores the options of each command, in the order they are shown, with their kind
// "list" are the roles and members allowed to do something, "boolean" is a yes or no, and the rest are numbers, with the unit they are asked in, how many stored units each one is, and their limits
const commandOptions = {
    chatCommands: {
        ban: { reasonNotNeeded: 'list', botsAllowed: 'list', canSoftBan: 'list', unlimitedTime: 'list', maxRegularTime: { unit: 'minutes', factor: 60000, min: 1 } },
        kick: { reasonNotNeeded: 'list', botsAllowed: 'list' },
        timeout: { reasonNotNeeded: 'list', botsAllowed: 'list', unlimitedTime: 'list', maxRegularTime: { unit: 'minutes', factor: 60000, min: 1, max: 40319 } },
        untimeout: { reasonNotNeeded: 'list', removeAny: 'list' },
        unban: { reasonNotNeeded: 'list', onlyOwnBans: 'boolean', protectAutomaticBans: 'boolean', unbanAny: 'list' },
        warn: { minimumTimeDifference: { unit: 'seconds', factor: 1000, min: 0, max: 86400 }, unlimitedFrequency: 'list' },
        rmwarn: { reasonNotNeeded: 'list', removeAny: 'list' },
        infractions: { canSeeAny: 'list' },
        slowmode: { reasonNotNeeded: 'list', unlimitedTime: 'list', maxRegularSeconds: { unit: 'seconds', factor: 1, min: 1, max: 21600 } },
        userinfo: { canSeeAny: 'list' },
        leaderboard: { hideNotPresent: 'boolean' },
        poll: { canEndAny: 'list' },
        dm: { anonymousMode: 'list' },
        images: { manageGuildImages: 'list', manageBotImages: 'list' }
    },
    messageCommands: {
        removeAndWarn: { minimumTimeDifference: { unit: 'seconds', factor: 1000, min: 0, max: 86400 }, unlimitedFrequency: 'list' }
    },
    userCommands: {
        warn: { minimumTimeDifference: { unit: 'seconds', factor: 1000, min: 0, max: 86400 }, unlimitedFrequency: 'list' }
    }
};

// Stores the emoji of each option
const optionEmojis = {
    reasonNotNeeded: '📝', botsAllowed: '🤖', canSoftBan: '🧹', unlimitedTime: '♾️ ', maxRegularTime: '⏱️ ', maxRegularSeconds: '⏱️ ',
    removeAny: '🗑️ ', onlyOwnBans: '🔒', protectAutomaticBans: '🤖', unbanAny: '🔓', canSeeAny: '👁️ ', canEndAny: '🏁', anonymousMode: '🕶️ ', minimumTimeDifference: '⏳', unlimitedFrequency: '⚡', hideNotPresent: '🙈', manageGuildImages: '🖼️ ', manageBotImages: '🤖'
};

// Function to get the translations of the options of the commands
function getLocale() {
    return getSharedLocale().commandOptions;
};

// Function to know if a command has options to configure (used by the lists of commands of the modules)
export function hasCommandOptions(commandType, fileName) {
    return Boolean(commandOptions[commandType] && commandOptions[commandType][fileName]);
};

// Function to get the name of a command as it is shown in Discord (chat commands start with a slash)
function getCommandName(commandType, fileName) {
    const name = client.locale.handlers.commands[commandType][fileName]?.appData?.name || fileName;
    return commandType === 'chatCommands' ? `/${name}` : name;
};

// Function to change an option of a command, in the database and in the loaded command (so it does not have to be reloaded)
async function setCommandOption(commandType, fileName, option, value) {
    await client.functions.db.setConfig(`commands.${commandType}.${fileName}.${option}`, value);
    if (client.commands && client.commands[commandType]) client.commands[commandType].filter(command => command.fileName === fileName).forEach(command => command.userConfig[option] = value);
};

// Function to get the text of the value of an option
async function getOptionText(option, kind, value) {
    if (kind === 'list') return `(${(value || []).length})`;
    if (kind === 'boolean') return `: ${getStatusText(value)}`;
    if (kind.unit === 'minutes') return `: ${client.functions.utils.formatDuration(value)}`;
    return `: ${await client.functions.utils.parseLocale(getLocale().secondsText, { seconds: value / kind.factor })}`;
};

// Submenu to configure a command, its status and its options
export async function commandOptionsMenu(commandType, fileName) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations, the options of the command and its current settings
        const locale = getLocale();
        const options = commandOptions[commandType][fileName];
        const commandConfig = await client.functions.db.getConfig(`commands.${commandType}.${fileName}`);
        const commandName = getCommandName(commandType, fileName);

        // Shows the explanation header and the status of the command
        console.log(`⚙️  ${await client.functions.utils.parseLocale(locale.headerMessage, { command: commandName })}.\n`);
        console.log(`${locale.status}: ${getStatusText(commandConfig.enabled)}\n`);

        // Generates the choices, with the status of the command and its options
        const choices = [{ name: commandConfig.enabled ? `🔴 ${locale.disable}` : `🟢 ${locale.enable}`, value: 'enabled' }];
        for (const [option, kind] of Object.entries(options)) choices.push({ name: `${optionEmojis[option]} ${locale.options[option]}${kind === 'list' ? ' ' : ''}${await getOptionText(option, kind, commandConfig[option])}`, value: option });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const choice = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices,
            pageSize: choices.length
        });

        // If the user wants to return, returns to the list of commands
        if (choice === 'return') return;

        // If the user wants to enable or disable the command
        if (choice === 'enabled') {
            await setCommandStatus(commandType, fileName, !commandConfig.enabled);
            continue;
        };

        // Stores the kind of the chosen option
        const kind = options[choice];

        // If it is a list of roles and members, shows its menu
        if (kind === 'list') await optionListMenu(commandType, fileName, choice);

        // If it is a yes or no, changes it
        else if (kind === 'boolean') await setCommandOption(commandType, fileName, choice, !commandConfig[choice]);

        // If it is a number, asks for it in its unit, and stores it in the unit of the database
        else {
            const value = await askNumber(locale.prompts[choice], Math.round(commandConfig[choice] / kind.factor), kind.min, kind.max);
            await setCommandOption(commandType, fileName, choice, value * kind.factor);
        };
    };
};

// Function to get the text of a role or a member of a list
async function getEntryText(entryId) {
    if (client.baseGuild.roles.cache.has(entryId)) return `👥 ${getRoleText(entryId)}`;
    return `👤 ${await getMemberText(entryId)}`;
};

// Submenu to configure the roles and members of an option of a command
async function optionListMenu(commandType, fileName, option) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations and the current list
        const locale = getLocale();
        const entries = [...(await client.functions.db.getConfig(`commands.${commandType}.${fileName}.${option}`) || [])];

        // Shows the name of the command and of the option, the explanation and the current list
        console.log(`${optionEmojis[option]} ${getCommandName(commandType, fileName)} › ${locale.options[option]}.\n`);
        console.log(`${locale.listExplanation}.\n`);
        if (entries.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else {
            for (const entryId of entries) console.log(`  • ${await getEntryText(entryId)}`);
            console.log();
        };

        // Generates the choices
        const choices = [
            { name: `➕ ${locale.addRole}`, value: 'addRole' },
            { name: `➕ ${locale.addMember}`, value: 'addMember' }
        ];
        if (entries.length > 0) choices.push({ name: `➖ ${locale.remove}`, value: 'remove' });
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the menu of the command
        if (action === 'return') return;

        // If the user wants to remove a role or a member
        if (action === 'remove') {

            // Generates the choices with the current entries
            const entryChoices = [];
            for (const entryId of entries) entryChoices.push({ name: `${await getEntryText(entryId)} - ${entryId}`, value: entryId });

            // Asks for the entry to remove, and removes it if one was selected
            const entryId = await select({
                message: `${locale.selectToRemove}:`,
                choices: [...entryChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });
            if (entryId !== 'return') await setCommandOption(commandType, fileName, option, entries.filter(otherEntryId => otherEntryId !== entryId));
            continue;
        };

        // Asks for the role or the member, and adds it if one was selected and it was not already on the list
        const entryId = action === 'addRole' ? await selectRole() : await selectMember();
        if (entryId && !entries.includes(entryId)) await setCommandOption(commandType, fileName, option, [...entries, entryId]);
    };
};
