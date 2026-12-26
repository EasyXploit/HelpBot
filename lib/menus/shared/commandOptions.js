// Imports the necessary libraries
import { select } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, getStatusText, getRoleText, getMemberText, selectRole, selectMember, askNumber, setCommandStatus } from './utils.js';    // Shared functions of the menus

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

    // Returns the translations of the options of the commands
    return getSharedLocale().commandOptions;
};

// Function to know if a command has options to configure (used by the lists of commands of the modules)
export function hasCommandOptions(commandType, fileName) {

    // Returns whether the command has options
    return Boolean(commandOptions[commandType] && commandOptions[commandType][fileName]);
};

// Function to get the name of a command as it is shown in Discord (chat commands start with a slash)
function getCommandName(commandType, fileName) {

    // Gets the name of the command in its locale, or the name of its file
    const name = client.locale.handlers.commands[commandType][fileName]?.appData?.name || fileName;

    // Returns it with a slash, if it is a slash command
    return commandType === 'chatCommands' ? `/${name}` : name;
};

// Function to change an option of a command, in the database and in the loaded command (so it does not have to be reloaded)
async function setCommandOption(commandType, fileName, option, value) {

    // Stores the option
    await client.functions.db.setConfig(`commands.${commandType}.${fileName}.${option}`, value);

    // Updates the option in the loaded command, if the commands are loaded
    if (client.commands && client.commands[commandType]) client.commands[commandType].filter(command => command.fileName === fileName).forEach(command => command.userConfig[option] = value);
};

// Function to get the text of the value of an option
async function getOptionText(option, kind, value) {

    // Returns the amount of items, if it is a list
    if (kind === 'list') return `(${(value || []).length})`;

    // Returns the status, if it is a yes or no
    if (kind === 'boolean') return `: ${getStatusText(value)}`;

    // Returns the duration, if it is in minutes
    if (kind.unit === 'minutes') return `: ${client.functions.utils.formatDuration(value)}`;

    // Returns the time in seconds otherwise
    return `: ${await client.functions.utils.parseLocale(getLocale().secondsText, { seconds: value / kind.factor })}`;
};

// Submenu to configure a command, its status and its options
export async function commandOptionsMenu(commandType, fileName) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the options of the command
        const options = commandOptions[commandType][fileName];

        // Stores its current settings
        const commandConfig = await client.functions.db.getConfig(`commands.${commandType}.${fileName}`);

        // Stores its name
        const commandName = getCommandName(commandType, fileName);

        // Shows the explanation header
        console.log(`⚙️  ${await client.functions.utils.parseLocale(locale.headerMessage, { command: commandName })}.\n`);

        // Shows the status of the command
        console.log(`${locale.status}: ${getStatusText(commandConfig.enabled)}\n`);

        // Stores the choice to enable or disable the command
        const choices = [{ name: commandConfig.enabled ? `🔴 ${locale.disable}` : `🟢 ${locale.enable}`, value: 'enabled' }];

        // Adds a choice for each option
        for (const [option, kind] of Object.entries(options)) choices.push({ name: `${optionEmojis[option]} ${locale.options[option]}${kind === 'list' ? ' ' : ''}${await getOptionText(option, kind, commandConfig[option])}`, value: option });

        // Adds the choice to return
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

            // Switches the status of the command
            await setCommandStatus(commandType, fileName, !commandConfig.enabled);

            // Shows the menu again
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

            // Asks for the number in its unit
            const value = await askNumber(locale.prompts[choice], Math.round(commandConfig[choice] / kind.factor), kind.min, kind.max);

            // Stores it in the unit of the database
            await setCommandOption(commandType, fileName, choice, value * kind.factor);
        };
    };
};

// Function to get the text of a role or a member of a list
async function getEntryText(entryId) {

    // Returns the name of the role, if it is a role
    if (client.baseGuild.roles.cache.has(entryId)) return `👥 ${getRoleText(entryId)}`;

    // Returns the name of the member otherwise
    return `👤 ${await getMemberText(entryId)}`;
};

// Submenu to configure the roles and members of an option of a command
async function optionListMenu(commandType, fileName, option) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current list
        const entries = [...(await client.functions.db.getConfig(`commands.${commandType}.${fileName}.${option}`) || [])];

        // Shows the name of the command and of the option
        console.log(`${optionEmojis[option]} ${getCommandName(commandType, fileName)} › ${locale.options[option]}.\n`);

        // Shows the explanation
        console.log(`${locale.listExplanation}.\n`);

        // Shows that the list is empty, if so
        if (entries.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else {

            // Shows each entry
            for (const entryId of entries) console.log(`  • ${await getEntryText(entryId)}`);

            // Leaves a blank line
            console.log();
        };

        // Generates the choices to add a role or a member
        const choices = [
            { name: `➕ ${locale.addRole}`, value: 'addRole' },
            { name: `➕ ${locale.addMember}`, value: 'addMember' }
        ];

        // Adds the choice to remove an entry, if there is any
        if (entries.length > 0) choices.push({ name: `➖ ${locale.remove}`, value: 'remove' });

        // Adds the choice to return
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

            // Declares the choices of the current entries
            const entryChoices = [];

            // Adds a choice for each entry
            for (const entryId of entries) entryChoices.push({ name: `${await getEntryText(entryId)} - ${entryId}`, value: entryId });

            // Asks for the entry to remove
            const entryId = await select({
                message: `${locale.selectToRemove}:`,
                choices: [...entryChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (entryId !== 'return') await setCommandOption(commandType, fileName, option, entries.filter(otherEntryId => otherEntryId !== entryId));

            // Shows the menu again
            continue;
        };

        // Asks for the role or the member
        const entryId = action === 'addRole' ? await selectRole() : await selectMember();

        // Adds it, if one was selected and it was not already on the list
        if (entryId && !entries.includes(entryId)) await setCommandOption(commandType, fileName, option, [...entries, entryId]);
    };
};
