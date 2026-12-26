// Imports the necessary libraries
import { select } from '@inquirer/prompts';                                     // Prompts of the console
import { stopInterval, startInterval } from '../../../loaders/intervals.js';    // Functions to stop and start the intervals
import { getSharedLocale, clearConsole, wait, getStatusText, getRoleText, getChannelText, confirm, askNumber, selectRole, selectChannel } from '../../shared/utils.js';    // Shared functions of the menus
import { getLocale, offerRewardsUpdate, offerResettingAbsent, offerResettingAll } from './utils.js';    // Functions of the engagement submenus
import rewardsMenu from './rewards.js';                                         // Submenu of the rewards

// Submenu to manage a list of roles or channels of the leveling configuration
async function listMenu(configKey, type) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations of the list
        const locale = getLocale().experienceMenu.lists[configKey];

        // Stores the current list
        const list = [...(await client.functions.db.getConfig(`leveling.${configKey}`) || [])];

        // Shows the explanation header
        console.log(`${type === 'role' ? '🚫' : '🔇'} ${locale.headerMessage}.\n`);

        // Shows the list, or that it is empty
        console.log(list.length > 0 ? list.map(id => `  • ${type === 'role' ? getRoleText(id) : getChannelText(id)}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Stores the choice to add an item
        const choices = [{ name: `➕ ${locale.add}`, value: 'add' }];

        // Adds the choice to remove an item, if there is any
        if (list.length > 0) choices.push({ name: `➖ ${locale.remove}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, aborts
        if (action === 'return') return;

        // If the user wants to add an item
        if (action === 'add') {

            // Asks for the role, or the channel or category
            const id = type === 'role' ? await selectRole() : await selectChannel([discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement, discord.ChannelType.GuildVoice, discord.ChannelType.GuildStageVoice, discord.ChannelType.GuildCategory]);

            // Adds it, if it is not in the list yet
            if (id && !list.includes(id)) await client.functions.db.setConfig(`leveling.${configKey}`, [...list, id]);

        // If the user wants to remove an item
        } else {

            // Asks for the item to remove
            const id = await select({
                message: `${locale.selectToRemove}:`,
                choices: [...list.map(id => ({ name: type === 'role' ? getRoleText(id) : getChannelText(id), value: id })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it
            if (id !== 'return') await client.functions.db.setConfig(`leveling.${configKey}`, list.filter(otherId => otherId !== id));
        };
    };
};

// Submenu to configure the experience system
export default async function experienceMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale().experienceMenu;

        // Stores the current settings
        const leveling = await client.functions.db.getConfig('leveling');

        // Shows the explanation header
        console.log(`⭐ ${locale.headerMessage}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            pageSize: 15,
            choices: [
                { name: leveling.experienceSystemEnabled ? `🔴 ${getLocale().choices.changeExperienceSystemStatus.disable}` : `🟢 ${getLocale().choices.changeExperienceSystemStatus.enable}`, value: 'changeExperienceSystemStatus' },
                { name: `🏆 ${locale.choices.rewards} (${leveling.rewards.length})`, value: 'rewards' },
                { name: `💬 ${locale.choices.rewardMessages}: ${getStatusText(leveling.rewardMessages)}`, value: 'rewardMessages' },
                { name: `🎙️  ${locale.choices.rewardVoice}: ${getStatusText(leveling.rewardVoice)}`, value: 'rewardVoice' },
                { name: `🔢 ${locale.choices.xpReward}: ${leveling.minimumXpReward} - ${leveling.maximumXpReward}`, value: 'xpReward' },
                { name: `⏱️  ${locale.choices.XPGainInterval}: ${leveling.XPGainInterval / 1000} s`, value: 'XPGainInterval' },
                { name: `⌛ ${locale.choices.minimumTimeBetweenMessages}: ${leveling.minimumTimeBetweenMessages / 1000} s`, value: 'minimumTimeBetweenMessages' },
                { name: `🚫 ${locale.choices.wontEarnXP} (${leveling.wontEarnXP.length})`, value: 'wontEarnXP' },
                { name: `🔇 ${locale.choices.nonXPChannels} (${leveling.nonXPChannels.length})`, value: 'nonXPChannels' },
                { name: `📣 ${locale.choices.notifyLevelUpOnChat}: ${getStatusText(leveling.notifyLevelUpOnChat)}`, value: 'notifyLevelUpOnChat' },
                { name: `✉️  ${locale.choices.notifyLevelUpOnVoice}: ${getStatusText(leveling.notifyLevelUpOnVoice)}`, value: 'notifyLevelUpOnVoice' },
                { name: `💾 ${locale.choices.preserveExperience}: ${getStatusText(leveling.preserveExperience)}`, value: 'preserveExperience' },
                { name: `🧹 ${locale.choices.resetExperience}`, value: 'resetExperience' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return to the engagement menu
            case 'return': {

                // Imports the engagement menu
                const engagementMenu = await import('../engagement.js');

                // Returns to the engagement menu
                return await engagementMenu.default();
            };

            // If the user wants to enable or disable the experience system
            case 'changeExperienceSystemStatus': {

                // Changes the experience system status
                await client.functions.db.setConfig('leveling.experienceSystemEnabled', !leveling.experienceSystemEnabled);

                // Checks whether the module is enabled
                const isModuleEnabled = await client.functions.db.getConfig('system.modules.engagement');

                // Offers to update the reward roles, if the experience system has started or stopped being active (the module must be enabled)
                await offerRewardsUpdate(isModuleEnabled && leveling.experienceSystemEnabled, isModuleEnabled && !leveling.experienceSystemEnabled);

                // Exits the switch
                break;
            };

            // If the user wants to manage the rewards
            case 'rewards':

                // Shows the menu of the rewards
                await rewardsMenu();

                // Exits the switch
                break;

            // If the user wants to change a setting that is enabled or disabled
            case 'rewardMessages':
            case 'notifyLevelUpOnChat':
            case 'notifyLevelUpOnVoice':

                // Switches the chosen setting
                await client.functions.db.setConfig(`leveling.${action}`, !leveling[action]);

                // Exits the switch
                break;

            // If the user wants to change whether XP is earned in voice channels
            case 'rewardVoice':

                // Changes the setting
                await client.functions.db.setConfig('leveling.rewardVoice', !leveling.rewardVoice);

                // If it has been enabled, starts counting the members that are already in voice channels, and if it has been disabled, stops counting them
                if (!leveling.rewardVoice) await client.functions.leveling.loadVoiceStates();
                else if (client.usersVoiceStates) delete client.usersVoiceStates;

                // Exits the switch
                break;

            // If the user wants to change the XP earned by reward
            case 'xpReward': {

                // Asks for the minimum
                const minimum = await askNumber(locale.prompts.enterMinimumXp, leveling.minimumXpReward, 1);

                // Asks for the maximum, which can not be lower than the minimum
                const maximum = await askNumber(locale.prompts.enterMaximumXp, Math.max(leveling.maximumXpReward, minimum), minimum);

                // Stores the minimum
                await client.functions.db.setConfig('leveling.minimumXpReward', minimum);

                // Stores the maximum
                await client.functions.db.setConfig('leveling.maximumXpReward', maximum);

                // Exits the switch
                break;
            };

            // If the user wants to change the interval to earn XP in voice channels
            case 'XPGainInterval': {

                // Asks for the interval, in seconds
                const seconds = await askNumber(locale.prompts.enterXPGainInterval, leveling.XPGainInterval / 1000, 10);

                // Stores it, in milliseconds
                await client.functions.db.setConfig('leveling.XPGainInterval', seconds * 1000);

                // Updates the interval of the voice time, if it is loaded
                if (client.intervals && client.intervals.updateVoiceTime) {

                    // Stores whether the interval was running
                    const wasRunning = !!client.intervals.updateVoiceTime.id;

                    // Stops the interval
                    stopInterval('updateVoiceTime');

                    // Changes the time of the interval
                    client.intervals.updateVoiceTime.interval = seconds * 1000;

                    // Starts the interval again, if it was running
                    if (wasRunning) startInterval('updateVoiceTime');
                };

                // Exits the switch
                break;
            };

            // If the user wants to change the minimum time between messages to earn XP
            case 'minimumTimeBetweenMessages': {

                // Asks for the time, in seconds
                const seconds = await askNumber(locale.prompts.enterMinimumTimeBetweenMessages, leveling.minimumTimeBetweenMessages / 1000, 0);

                // Stores the time in milliseconds
                await client.functions.db.setConfig('leveling.minimumTimeBetweenMessages', seconds * 1000);

                // Exits the switch
                break;
            };

            // If the user wants to change whether the experience and the level of the members who leave are preserved
            case 'preserveExperience':

                // Changes the setting
                await client.functions.db.setConfig('leveling.preserveExperience', !leveling.preserveExperience);

                // If it has been disabled, offers to reset the experience and the level of the members that are no longer in the guild
                if (leveling.preserveExperience) await offerResettingAbsent(['experience', 'level'], locale.resetAbsent);

                // Exits the switch
                break;

            // If the user wants to reset the experience and the level of all the members
            case 'resetExperience':

                // Resets them, if confirmed
                if (!await offerResettingAll(['experience', 'level'], locale.resetAll)) break;

                // If there are rewards, offers to also remove the reward roles from all the members
                if (leveling.rewards.length > 0 && await confirm(locale.resetAll.removeRolesPrompt)) {

                    // Shows that the roles are being removed
                    console.log(`\n⏳ ${getLocale().rewardsUpdate.processing}...`);

                    // Removes the reward roles from all the members
                    const result = await client.functions.leveling.removeAllRewards();

                    // Shows that the bot is missing permissions, or the result
                    if (result === null) console.log(`\n❌ ${getLocale().rewardsUpdate.missingPermissions}.`);
                    else console.log(`\n🟢 ${await client.functions.utils.parseLocale(getLocale().rewardsUpdate.removed, { count: result })}.`);

                    // Waits 3 seconds
                    await wait(3);
                };

                // Exits the switch
                break;

            // If the user wants to manage the roles that won't earn XP
            case 'wontEarnXP':

                // Shows the menu of the roles that do not earn experience
                await listMenu('wontEarnXP', 'role');

                // Exits the switch
                break;

            // If the user wants to manage the channels without XP
            case 'nonXPChannels':

                // Shows the menu of the channels that do not give experience
                await listMenu('nonXPChannels', 'channel');

                // Exits the switch
                break;

        };
    };
};
