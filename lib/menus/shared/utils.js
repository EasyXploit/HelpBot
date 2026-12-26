// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';    // Prompts of the console
import { splashLogo } from 'helpbot/loaders';         // Logo of the console

// Function to get the translations shared by the menus
export function getSharedLocale() {

    // Returns the shared translations of the menus
    return client.locale.lib.menus.shared;
};

// Function to get a signal for a prompt, which allows to cancel it from outside (for example, when the bot is removed from its last guild)
export function getPromptSignal() {

    // Creates a new controller to abort the current prompt
    global.currentPromptController = new AbortController();

    // Returns its signal
    return global.currentPromptController.signal;
};

// Function to clear the console
export async function clearConsole() {
    // Cleans the console
    process.stdout.write('\u001b[2J\u001b[0;0H');

    // Shows the logo
    await splashLogo(client.locale.lib.loaders.splashLogo);
};

// Function to wait some seconds, so the user can read a message
export async function wait(seconds) {

    // Waits the given seconds
    await new Promise(resolve => setTimeout(resolve, seconds * 1000));
};

// Function to get the text that shows a status
export function getStatusText(enabled) {

    // Returns the enabled or the disabled status
    return enabled ? `🟢 ${client.locale.status.enabled}` : `🔴 ${client.locale.status.disabled}`;
};

// Function to get the text that shows a role (its name, its ID if it could not be found, or none if there is no role)
export function getRoleText(roleId) {

    // Returns that there is none, if there is no role
    if (!roleId) return getSharedLocale().none;

    // Gets the role
    const role = client.baseGuild.roles.cache.get(roleId);

    // Returns its name, or its ID if it does not exist
    return role ? `@${role.name}` : `ID: ${roleId}`;
};

// Function to get the text that shows a channel (its name, with a folder if it is a category, its ID if it could not be found, or none if there is no channel)
export function getChannelText(channelId) {

    // Returns that there is none, if there is no channel
    if (!channelId) return getSharedLocale().none;

    // Gets the channel
    const channel = client.baseGuild.channels.cache.get(channelId);

    // Returns its ID, if it does not exist
    if (!channel) return `ID: ${channelId}`;

    // Returns its name, with a folder if it is a category
    return channel.type === discord.ChannelType.GuildCategory ? `📁 ${channel.name}` : `#${channel.name}`;
};

// Function to get the text that shows a member (its username and nickname, its ID if it could not be found, or none if there is no member)
export async function getMemberText(memberId) {

    // Returns that there is none, if there is no member
    if (!memberId) return getSharedLocale().none;

    // Fetches the member
    const member = await client.functions.utils.fetch('member', memberId);

    // Returns its name, or its ID if it was not found
    return member ? formatMember(member) : `ID: ${memberId}`;
};

// Function to format the name of a member (its username, and its nickname if it has one)
function formatMember(member) {

    // Returns the username, with the nickname if it has one
    return `@${member.user.username}${member.nickname ? ` (${member.nickname})` : ''}`;
};

// Function to ask for a yes or no confirmation
export async function confirm(message) {

    // Stores the shared translations
    const locale = getSharedLocale();

    // Asks for a yes or a no
    return await select({
        message: message,
        choices: [
            { name: `✅ ${locale.yes}`, value: true },
            { name: `❌ ${locale.no}`, value: false }
        ]
    });
};

// Function to ask for a whole number between a minimum and a maximum (or the current value, if nothing is written)
export async function askNumber(message, currentValue, minimum, maximum = Infinity) {

    // Stores the shared translations
    const locale = getSharedLocale();

    // Asks for the number
    const value = await input({
        message: `${message}:`,
        default: currentValue !== undefined ? currentValue.toString() : undefined,
        validate: v => /^\d+$/.test(v.trim()) && parseInt(v) >= minimum && parseInt(v) <= maximum ? true : (maximum === Infinity ? locale.invalidMinimum : locale.invalidNumber).replace('{{minimum}}', minimum).replace('{{maximum}}', maximum)
    });

    // Returns it as a number
    return parseInt(value);
};

// Function to choose a role of the guild (excluding @everyone and the roles managed by integrations), that returns its ID (or null if no role was chosen)
// If "allowClear" is true, it also offers to clear the role, and returns an empty string if the user chooses it
export async function selectRole({ allowClear = false } = {}) {

    // Stores the translations
    const locale = getSharedLocale();

    // Asks for the search method
    const searchMethod = await select({
        message: `${locale.selectSearchMethod}:`,
        choices: [
            { name: locale.searchRoleByName, value: 'name' },
            { name: locale.enterRoleIdManually, value: 'id' },
            ...(allowClear ? [{ name: locale.clearRole, value: 'clear' }] : []),
            { name: `↩️  ${locale.return}`, value: 'return' }
        ]
    });

    // If the user wants to return, aborts
    if (searchMethod === 'return') return null;

    // If the user wants to clear the role, returns an empty string
    if (searchMethod === 'clear') return '';

    // Fetches all roles in the guild, and filters the valid ones
    const roles = (await client.baseGuild.roles.fetch()).filter(role => role.id !== client.baseGuild.id && !role.managed);

    // If search method is by name
    if (searchMethod === 'name') {

        // Asks for the name to search
        const query = await input({ message: `${locale.enterRoleNameSearch}:` });

        // Filters the roles by name
        const filtered = roles.filter(role => role.name.toLowerCase().includes(query.toLowerCase()));

        // If no roles were found
        if (filtered.size === 0) {

            // Shows an error, as no roles were found
            console.log(`\n🔴 ${locale.noRolesFound}.`);

            // Waits 2 seconds
            await wait(2);

            // Returns that no role was chosen
            return null;
        };

        // Shows the found roles
        const selected = await select({
            message: `${locale.selectRole}:`,
            choices: [...filtered.map(role => ({ name: `@${role.name} - ${role.id}`, value: role.id })).slice(0, 25), { name: `↩️  ${locale.return}`, value: 'return' }]
        });

        // Returns the chosen role, or that no role was chosen
        return selected === 'return' ? null : selected;
    };

    // Asks for the ID of the role
    const roleId = (await input({
        message: `${locale.enterRoleId}:`,
        validate: v => v.trim().length > 0 ? true : locale.emptyValue
    })).trim();

    // If the role does not exist or is not valid
    if (!roles.has(roleId)) {

        // Shows an error, as the role was not found
        console.log(`\n🔴 ${locale.roleNotFound}.`);

        // Waits 2 seconds
        await wait(2);

        // Returns that no role was chosen
        return null;
    };

    // Returns the chosen role
    return roleId;
};

// Function to choose a channel of the guild, of the provided types (text channels by default), that returns its ID (or null if no channel was chosen)
export async function selectChannel(validTypes = [discord.ChannelType.GuildText]) {

    // Stores the translations
    const locale = getSharedLocale();

    // Asks for the search method
    const searchMethod = await select({
        message: `${locale.selectSearchMethod}:`,
        choices: [
            { name: locale.searchChannelByName, value: 'name' },
            { name: locale.enterChannelIdManually, value: 'id' },
            { name: `↩️  ${locale.return}`, value: 'return' }
        ]
    });

    // If the user wants to return, aborts
    if (searchMethod === 'return') return null;

    // Fetches all channels in the guild, and filters the ones of the valid types
    const channels = (await client.baseGuild.channels.fetch()).filter(channel => channel && validTypes.includes(channel.type));

    // If search method is by name
    if (searchMethod === 'name') {

        // Asks for the name to search
        const query = await input({ message: `${locale.enterChannelNameSearch}:` });

        // Filters the channels by name
        const filtered = channels.filter(channel => channel.name.toLowerCase().includes(query.toLowerCase()));

        // If no channels were found
        if (filtered.size === 0) {

            // Shows an error, as no channels were found
            console.log(`\n🔴 ${locale.noChannelsFound}.`);

            // Waits 2 seconds
            await wait(2);

            // Returns that no channel was chosen
            return null;
        };

        // Shows the found channels
        const selected = await select({
            message: `${locale.selectChannel}:`,
            choices: [...filtered.map(channel => ({ name: `${getChannelText(channel.id)} - ${channel.id}`, value: channel.id })).slice(0, 25), { name: `↩️  ${locale.return}`, value: 'return' }]
        });

        // Returns the chosen channel, or that no channel was chosen
        return selected === 'return' ? null : selected;
    };

    // Asks for the ID of the channel
    const channelId = (await input({
        message: `${locale.enterChannelId}:`,
        validate: v => v.trim().length > 0 ? true : locale.emptyValue
    })).trim();

    // If the channel does not exist or is not valid
    if (!channels.has(channelId)) {

        // Shows an error, as no channel was found
        console.log(`\n🔴 ${locale.noChannelsFound}.`);

        // Waits 2 seconds
        await wait(2);

        // Returns that no channel was chosen
        return null;
    };

    // Returns the chosen channel
    return channelId;
};

// Function to choose a member of the guild, that returns its ID (or null if no member was chosen)
export async function selectMember() {

    // Stores the translations
    const locale = getSharedLocale();

    // Asks for the search method
    const searchMethod = await select({
        message: `${locale.selectSearchMethod}:`,
        choices: [
            { name: locale.searchMemberByName, value: 'name' },
            { name: locale.enterMemberIdManually, value: 'id' },
            { name: `↩️  ${locale.return}`, value: 'return' }
        ]
    });

    // If the user wants to return, aborts
    if (searchMethod === 'return') return null;

    // If search method is by name
    if (searchMethod === 'name') {

        // Asks for the name to search
        const query = (await input({ message: `${locale.enterMemberNameSearch}:` })).trim();

        // Looks for the cached members whose username or nickname contains the text
        const cached = client.baseGuild.members.cache.filter(member => member.user.username.toLowerCase().includes(query.toLowerCase()) || (member.nickname && member.nickname.toLowerCase().includes(query.toLowerCase())));

        // Asks Discord for the members whose username or nickname starts with it
        const fetched = await client.baseGuild.members.fetch({ query: query, limit: 25 }).catch(() => new discord.Collection());

        // Joins both lists
        const found = cached.concat(fetched);

        // If no members were found
        if (found.size === 0) {

            // Shows an error, as no members were found
            console.log(`\n🔴 ${locale.noMembersFound}.`);

            // Waits 2 seconds
            await wait(2);

            // Returns that no member was chosen
            return null;
        };

        // Shows the found members
        const selected = await select({
            message: `${locale.selectMember}:`,
            choices: [...found.map(member => ({ name: `${formatMember(member)} - ${member.id}`, value: member.id })).slice(0, 25), { name: `↩️  ${locale.return}`, value: 'return' }]
        });

        // Returns the chosen member, or that no member was chosen
        return selected === 'return' ? null : selected;
    };

    // Asks for the ID of the member
    const memberId = (await input({
        message: `${locale.enterMemberId}:`,
        validate: v => v.trim().length > 0 ? true : locale.emptyValue
    })).trim();

    // Looks for the member
    const member = await client.functions.utils.fetch('member', memberId);

    // If the member does not exist
    if (!member) {

        // Shows an error, as the member was not found
        console.log(`\n🔴 ${locale.memberNotFound}.`);

        // Waits 2 seconds
        await wait(2);

        // Returns that no member was chosen
        return null;
    };

    // Returns the chosen member
    return member.id;
};

// Function to enable or disable a command, in the database and in the loaded commands (there is no need to reload all of them, as the disabled commands remain registered in Discord)
export async function setCommandStatus(commandType, fileName, enabled) {

    // Updates the status of the command in the database
    await client.functions.db.setConfig(`commands.${commandType}.${fileName}.enabled`, enabled);

    // Updates the status of the loaded command, if it is loaded
    if (client.commands && client.commands[commandType]) client.commands[commandType].filter(command => command.fileName === fileName).forEach(command => command.userConfig.enabled = enabled);
};
