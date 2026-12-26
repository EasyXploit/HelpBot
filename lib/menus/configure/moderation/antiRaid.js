// Imports the necessary libraries
import { select } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, getStatusText, getChannelText, getRoleText, getMemberText, askNumber, selectChannel, selectRole, selectMember } from '../../shared/utils.js';    // Shared functions of the menus

// Function to get the translations of the waves of accounts menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.antiRaidMenu;
};

// Function to get the summary of the system (used by the moderation menu)
export async function getAntiRaidSummary() {

    // Returns the status of the anti-raid system
    return getStatusText(await client.functions.db.getConfig('moderation.antiRaid.enabled'));
};

// Submenu to configure the detection of the waves of accounts and the lockdowns of the server
export default async function antiRaidMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the names of the verification levels
        const levels = client.locale.lib.antiRaid.measures.verificationLevels;

        // Stores the current settings
        const config = await client.functions.db.getConfig('moderation.antiRaid');

        // Shows the explanation header
        console.log(`🌊 ${locale.headerMessage}.\n`);

        // Shows a warning if the bot can not change the server, which is needed for the measures
        if (await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['ManageGuild'])) console.log(`⚠️  ${locale.missingPermissionWarning}.\n`);

        // Generates the main choices
        const choices = [
            { name: `🔍 ${locale.choices.enabled}: ${getStatusText(config.enabled)}`, value: 'enabled' },
            { name: `#️⃣  ${locale.choices.channel}: ${getChannelText(config.channelId)}`, value: 'channel' },
            { name: `🔔 ${locale.choices.mentions} (${(config.mentions || []).length})`, value: 'mentions' },
            { name: `⏱️  ${locale.choices.window}: ${config.windowSeconds} s`, value: 'window' },
            { name: `👥 ${locale.choices.minJoins}: ${config.minJoins}`, value: 'minJoins' },
            { name: `📈 ${locale.choices.multiplier}: ×${config.multiplier}`, value: 'multiplier' },
            { name: `🎂 ${locale.choices.maxAccountAge}: ${config.maxAccountAge > 0 ? await client.functions.utils.parseLocale(locale.daysText, { days: config.maxAccountAge }) : locale.allAccounts}`, value: 'maxAccountAge' },
            { name: `🍃 ${locale.choices.calm}: ${config.calmMinutes} min`, value: 'calm' },
            { name: `⏸️  ${locale.choices.pauseInvites}: ${getStatusText(config.pauseInvites)}`, value: 'pauseInvites' },
            { name: `🛡️  ${locale.choices.raiseVerification}: ${config.raiseVerification ? levels[config.verificationLevel] : getStatusText(false)}`, value: 'raiseVerification' },
            { name: `🚪 ${locale.choices.joinAction}: ${locale.joinActions[config.joinAction]}`, value: 'joinAction' }
        ];

        // Adds the duration of the timeout, if the members who join are timed out
        if (config.joinAction === 'timeout') choices.push({ name: `🔇 ${locale.choices.joinTimeout}: ${client.functions.utils.formatDuration(config.joinTimeoutDuration)}`, value: 'joinTimeout' });

        // Adds the duration of the lockdown and the choice to return
        choices.push(
            { name: `🔒 ${locale.choices.lockdownDuration}: ${client.functions.utils.formatDuration(config.lockdownDuration)}`, value: 'lockdownDuration' },
            { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
        );

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices,
            pageSize: choices.length
        });

        // Depending on the chosen setting
        switch (setting) {

            // If the user wants to return, returns to the moderation menu
            case 'return': {

                // Imports the moderation menu
                const moderationMenu = await import('../moderation.js');

                // Returns to the moderation menu
                return await moderationMenu.default();
            };

            // If the user wants to enable or disable the detection, or the pause of the invites
            case 'enabled':
            case 'pauseInvites':

                // Switches the chosen setting
                await client.functions.db.setConfig(`moderation.antiRaid.${setting}`, !config[setting]);

                // Exits the switch
                break;

            // If the user wants to change the channel where the waves and the lockdowns are managed
            case 'channel': {

                // Asks for the channel
                const channelId = await selectChannel([discord.ChannelType.GuildText]);

                // Stores the channel, if one was selected
                if (channelId) await client.functions.db.setConfig('moderation.antiRaid.channelId', channelId);

                // Exits the switch
                break;
            };

            // If the user wants to configure the roles and members mentioned in the messages of the channel
            case 'mentions':

                // Shows the menu of the mentions
                await mentionsMenu();

                // Exits the switch
                break;

            // If the user wants to change the window in which the joins are counted (in seconds)
            case 'window':

                // Asks for the time window and stores it
                await client.functions.db.setConfig('moderation.antiRaid.windowSeconds', await askNumber(locale.prompts.window, config.windowSeconds, 10, 3600));

                // Exits the switch
                break;

            // If the user wants to change the minimum amount of joins of a wave
            case 'minJoins':

                // Asks for the minimum of joins and stores it
                await client.functions.db.setConfig('moderation.antiRaid.minJoins', await askNumber(locale.prompts.minJoins, config.minJoins, 2, 1000));

                // Exits the switch
                break;

            // If the user wants to change how many times more joins than usual are needed
            case 'multiplier':

                // Asks for the multiplier and stores it
                await client.functions.db.setConfig('moderation.antiRaid.multiplier', await askNumber(locale.prompts.multiplier, config.multiplier, 1, 100));

                // Exits the switch
                break;

            // If the user wants to change the maximum age of the accounts that count (in days, 0 to count all of them)
            case 'maxAccountAge':

                // Asks for the maximum age of the accounts and stores it
                await client.functions.db.setConfig('moderation.antiRaid.maxAccountAge', await askNumber(locale.prompts.maxAccountAge, config.maxAccountAge, 0, 3650));

                // Exits the switch
                break;

            // If the user wants to change the minutes without a wave that have to pass for it to end
            case 'calm':

                // Asks for the calm time and stores it
                await client.functions.db.setConfig('moderation.antiRaid.calmMinutes', await askNumber(locale.prompts.calm, config.calmMinutes, 1, 1440));

                // Exits the switch
                break;

            // If the user wants to change the verification level (or not to raise it)
            case 'raiseVerification': {

                // Asks for the verification level
                const level = await select({
                    message: `${locale.prompts.verificationLevel}:`,
                    default: config.raiseVerification ? config.verificationLevel : 0,
                    choices: [
                        { name: locale.noRaise, value: 0 },
                        ...[1, 2, 3, 4].map(level => ({ name: `${levels[level]} · ${locale.levelDescriptions[level]}`, value: level }))
                    ]
                });

                // Stores whether the verification level has to be raised
                await client.functions.db.setConfig('moderation.antiRaid.raiseVerification', level > 0);

                // Stores the level, if it has to be raised
                if (level > 0) await client.functions.db.setConfig('moderation.antiRaid.verificationLevel', level);

                // Exits the switch
                break;
            };

            // If the user wants to change what happens to the accounts that join during a wave
            case 'joinAction': {

                // Asks for the action to take with the members who join
                const joinAction = await select({
                    message: `${locale.prompts.joinAction}:`,
                    default: config.joinAction,
                    choices: ['none', 'timeout', 'kick'].map(joinAction => ({ name: locale.joinActions[joinAction], value: joinAction }))
                });

                // Stores the action
                await client.functions.db.setConfig('moderation.antiRaid.joinAction', joinAction);

                // Exits the switch
                break;
            };

            // If the user wants to change the duration of the timeout of the accounts that join during a wave (in minutes, up to 28 days)
            case 'joinTimeout':

                // Asks for the duration of the timeout and stores it
                await client.functions.db.setConfig('moderation.antiRaid.joinTimeoutDuration', await askNumber(locale.prompts.joinTimeout, Math.round(config.joinTimeoutDuration / 60000), 1, 40319) * 60000);

                // Exits the switch
                break;

            // If the user wants to change the default duration of the lockdowns (in minutes, up to 7 days)
            case 'lockdownDuration':

                // Asks for the duration of the lockdown and stores it
                await client.functions.db.setConfig('moderation.antiRaid.lockdownDuration', await askNumber(locale.prompts.lockdownDuration, Math.round(config.lockdownDuration / 60000), 1, 10080) * 60000);

                // Exits the switch
                break;
        };
    };
};

// Function to get the text of a mentioned role or member
async function getMentionText(id) {

    // Returns the name of the role, if it is a role
    if (client.baseGuild.roles.cache.has(id)) return `👥 ${getRoleText(id)}`;

    // Returns the name of the member otherwise
    return `👤 ${await getMemberText(id)}`;
};

// Submenu to manage the roles and members mentioned in the messages of the channel of the system
async function mentionsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current list
        const mentions = [...(await client.functions.db.getConfig('moderation.antiRaid.mentions') || [])];

        // Shows the explanation header
        console.log(`🔔 ${locale.mentionsHeader}.\n`);

        // Shows the list, or that it is empty
        console.log(mentions.length > 0 ? (await Promise.all(mentions.map(async id => `  • ${await getMentionText(id)}`))).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Stores the choices to add a role or a member
        const choices = [
            { name: `👥 ${locale.addMentionRole}`, value: 'addRole' },
            { name: `👤 ${locale.addMentionMember}`, value: 'addMember' }
        ];

        // Adds the choice to remove a mention, if there is any
        if (mentions.length > 0) choices.push({ name: `➖ ${locale.removeMention}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, aborts
        if (action === 'return') return;

        // If the user wants to add a role or a member, asks for it and adds it (if it is not in the list yet)
        if (action === 'addRole' || action === 'addMember') {

            // Asks for the role or the member
            const id = action === 'addRole' ? await selectRole() : await selectMember();

            // Adds it, if one was selected and it was not already on the list
            if (id && !mentions.includes(id)) await client.functions.db.setConfig('moderation.antiRaid.mentions', [...mentions, id]);

        // If the user wants to remove a role or a member, asks for it and removes it
        } else {

            // Asks for the mention to remove
            const id = await select({
                message: `${locale.selectMentionToRemove}:`,
                choices: [...await Promise.all(mentions.map(async id => ({ name: await getMentionText(id), value: id }))), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (id !== 'return') await client.functions.db.setConfig('moderation.antiRaid.mentions', mentions.filter(otherId => otherId !== id));
        };
    };
};
