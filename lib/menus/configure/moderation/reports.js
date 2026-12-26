// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, wait, getStatusText, getChannelText, getRoleText, getMemberText, selectChannel, selectRole, selectMember, askNumber } from '../../shared/utils.js';    // Shared functions of the menus

// Stores the sanctions that can be applied from the reports
const quickActionTypes = ['warn', 'deleteMessage', 'timeout', 'kick', 'ban'];

// Function to get the translations of the reports menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.reportsMenu;
};

// Submenu to configure the reports
export default async function reportsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current settings
        const reportsConfig = await client.functions.db.getConfig('moderation.reports');

        // Shows the explanation header
        console.log(`📢 ${locale.headerMessage}.\n`);

        // Shows the current status
        console.log(`${locale.status}: ${getStatusText(reportsConfig.enabled)}\n`);

        // Stores the limits
        const limits = reportsConfig.limits;

        // Stores the text of the maximum amount of reports
        const limitText = limits.maxReports > 0 ? await client.functions.utils.parseLocale(locale.prompts.limitText, { count: limits.maxReports, minutes: limits.timeWindow / 60000 }) : client.locale.status.disabled;

        // Stores the text of the time between reports of the same member
        const cooldownText = limits.sameMemberCooldown > 0 ? await client.functions.utils.parseLocale(locale.prompts.minutesText, { minutes: limits.sameMemberCooldown / 60000 }) : client.locale.status.disabled;

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: reportsConfig.enabled ? `🔴 ${locale.choices.disable}` : `🟢 ${locale.choices.enable}`, value: 'toggle' },
                { name: `#️⃣  ${locale.choices.channel}: ${getChannelText(reportsConfig.channelId)}`, value: 'channel' },
                { name: `🛡️  ${locale.choices.handlers} (${reportsConfig.handlers.length})`, value: 'handlers' },
                { name: `🔔 ${locale.choices.mentionRoles} (${reportsConfig.mentionRoles.length})`, value: 'mentionRoles' },
                { name: `⚡ ${locale.choices.quickActions} (${reportsConfig.quickActions.length}/${quickActionTypes.length})`, value: 'quickActions' },
                { name: `🔇 ${locale.choices.timeoutDurations} (${reportsConfig.timeoutDurations.length})`, value: 'timeoutDurations' },
                { name: `📨 ${locale.choices.notifyReporters}: ${getStatusText(reportsConfig.notifyReporters)}`, value: 'notifyReporters' },
                { name: `💬 ${locale.choices.replyTemplates} (${reportsConfig.replyTemplates.length})`, value: 'replyTemplates' },
                { name: `🤖 ${locale.choices.autoModeration}`, value: 'autoModeration' },
                { name: `⏱️  ${locale.choices.limit}: ${limitText}`, value: 'limit' },
                { name: `👤 ${locale.choices.sameMemberCooldown}: ${cooldownText}`, value: 'sameMemberCooldown' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Depending on the chosen action
        switch (action) {

            // If the user wants to return to the moderation menu
            case 'return': {

                // Imports the moderation menu
                const moderationMenu = await import('../moderation.js');

                // Returns to the moderation menu
                return await moderationMenu.default();
            };

            // If the user wants to enable or disable the reports
            case 'toggle': {

                // If they are being enabled without a channel, warns that it has to be configured first
                if (!reportsConfig.enabled && !reportsConfig.channelId) {

                    // Shows an error, as there is no channel
                    console.log(`\n❌ ${locale.prompts.noChannelError}.`);

                    // Waits 3 seconds
                    await wait(3);

                    // Exits the switch
                    break;
                };

                // Changes the status
                await client.functions.db.setConfig('moderation.reports.enabled', !reportsConfig.enabled);

                // Exits the switch
                break;
            };

            // If the user wants to change the channel of the reports
            case 'channel': {

                // Asks for the channel
                const channelId = await selectChannel([discord.ChannelType.GuildText]);

                // If a channel was selected
                if (channelId) {

                    // Stores the channel
                    await client.functions.db.setConfig('moderation.reports.channelId', channelId);

                    // Shows a success message
                    console.log(`\n🟢 ${locale.prompts.channelSuccess}`);

                    // Waits 2 seconds
                    await wait(2);
                };

                // Exits the switch
                break;
            };

            // If the user wants to configure the members and roles that can handle the reports
            case 'handlers':

                // Shows the menu of the handlers
                await handlersMenu();

                // Exits the switch
                break;

            // If the user wants to configure the roles to mention
            case 'mentionRoles':

                // Shows the menu of the roles to mention
                await mentionRolesMenu();

                // Exits the switch
                break;

            // If the user wants to configure the sanctions that can be applied from the reports
            case 'quickActions':

                // Shows the menu of the quick actions
                await quickActionsMenu();

                // Exits the switch
                break;

            // If the user wants to configure the durations of the timeouts that can be applied from the reports
            case 'timeoutDurations':

                // Shows the menu of the timeout durations
                await timeoutDurationsMenu();

                // Exits the switch
                break;

            // If the user wants to change whether the reporters are notified when their report is closed
            case 'notifyReporters':

                // Switches whether the reporters are notified
                await client.functions.db.setConfig('moderation.reports.notifyReporters', !reportsConfig.notifyReporters);

                // Exits the switch
                break;

            // If the user wants to configure the templates of the replies to the reporters
            case 'replyTemplates':

                // Shows the menu of the reply templates
                await replyTemplatesMenu();

                // Exits the switch
                break;

            // If the user wants to configure the automatic moderation
            case 'autoModeration':

                // Shows the menu of the automatic moderation
                await autoModerationMenu();

                // Exits the switch
                break;

            // If the user wants to change the limit of reports in a time window
            case 'limit': {

                // Asks for the maximum amount of reports
                const maxReports = await askNumber(locale.prompts.enterMaxReports, limits.maxReports, 0);

                // Asks for the time window, if the limit is enabled
                const minutes = maxReports > 0 ? await askNumber(locale.prompts.enterTimeWindow, limits.timeWindow / 60000, 1) : limits.timeWindow / 60000;

                // Stores the maximum amount of reports
                await client.functions.db.setConfig('moderation.reports.limits.maxReports', maxReports);

                // Stores the time window in milliseconds
                await client.functions.db.setConfig('moderation.reports.limits.timeWindow', minutes * 60000);

                // Exits the switch
                break;
            };

            // If the user wants to change the time to wait to report the same member again
            case 'sameMemberCooldown': {

                // Asks for the time in minutes
                const minutes = await askNumber(locale.prompts.enterSameMemberCooldown, limits.sameMemberCooldown / 60000, 0);

                // Stores the time in milliseconds
                await client.functions.db.setConfig('moderation.reports.limits.sameMemberCooldown', minutes * 60000);

                // Exits the switch
                break;
            };
        };
    };
};

// Submenu to configure the roles to mention when a new report is received
async function mentionRolesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current roles
        const mentionRoles = [...(await client.functions.db.getConfig('moderation.reports.mentionRoles') || [])];

        // Shows the explanation header
        console.log(`🔔 ${locale.prompts.mentionRolesHeader}.\n`);

        // Shows the current roles, or that there are none
        console.log(mentionRoles.length > 0 ? mentionRoles.map(roleId => `  • ${getRoleText(roleId)}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Stores the choice to add a role
        const choices = [{ name: `➕ ${locale.prompts.addRole}`, value: 'add' }];

        // Adds the choice to remove a role, if there is any
        if (mentionRoles.length > 0) choices.push({ name: `➖ ${locale.prompts.removeRole}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // If the user wants to add a role
        if (action === 'add') {

            // Asks for the role
            const roleId = await selectRole();

            // Adds it, if one was selected and it was not already on the list
            if (roleId && !mentionRoles.includes(roleId)) await client.functions.db.setConfig('moderation.reports.mentionRoles', [...mentionRoles, roleId]);

        // If the user wants to remove a role
        } else {

            // Asks for the role to remove
            const roleId = await select({
                message: `${locale.prompts.selectRoleToRemove}:`,
                choices: [...mentionRoles.map(roleId => ({ name: getRoleText(roleId), value: roleId })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (roleId !== 'return') await client.functions.db.setConfig('moderation.reports.mentionRoles', mentionRoles.filter(otherRoleId => otherRoleId !== roleId));
        };
    };
};

// Function to get the text of a handler of the reports, which can be a role or a member
async function getHandlerText(handlerId) {

    // If it is a role, returns its name
    if (client.baseGuild.roles.cache.has(handlerId)) return `👥 ${getRoleText(handlerId)}`;

    // Otherwise, returns the name of the member (or its Id, if it is not found)
    return `👤 ${await getMemberText(handlerId)}`;
};

// Submenu to configure the members and roles that can handle the reports
async function handlersMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current handlers
        const handlers = [...(await client.functions.db.getConfig('moderation.reports.handlers') || [])];

        // Shows the explanation header
        console.log(`🛡️  ${locale.prompts.handlersHeader}.\n`);

        // Shows that the list is empty, if so
        if (handlers.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else {

            // Shows each handler
            for (const handlerId of handlers) console.log(`  • ${await getHandlerText(handlerId)}`);

            // Leaves a blank line
            console.log();
        };

        // Generates the choices to add a member or a role
        const choices = [
            { name: `➕ ${locale.prompts.addMember}`, value: 'addMember' },
            { name: `➕ ${locale.prompts.addRole}`, value: 'addRole' }
        ];

        // Adds the choice to remove a handler, if there is any
        if (handlers.length > 0) choices.push({ name: `➖ ${locale.prompts.removeHandler}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // If the user wants to add a member or a role
        if (action === 'addMember' || action === 'addRole') {

            // Asks for the member or the role
            const handlerId = action === 'addMember' ? await selectMember() : await selectRole();

            // Adds it, if one was selected and it was not already on the list
            if (handlerId && !handlers.includes(handlerId)) await client.functions.db.setConfig('moderation.reports.handlers', [...handlers, handlerId]);

        // If the user wants to remove a handler
        } else {

            // Declares the choices of the current handlers
            const handlerChoices = [];

            // Adds a choice for each handler
            for (const handlerId of handlers) handlerChoices.push({ name: `${await getHandlerText(handlerId)} - ${handlerId}`, value: handlerId });

            // Asks for the handler to remove
            const handlerId = await select({
                message: `${locale.prompts.selectHandlerToRemove}:`,
                choices: [...handlerChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (handlerId !== 'return') await client.functions.db.setConfig('moderation.reports.handlers', handlers.filter(otherHandlerId => otherHandlerId !== handlerId));
        };
    };
};

// Submenu to configure the sanctions that can be applied from the reports
async function quickActionsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current sanctions
        const quickActions = await client.functions.db.getConfig('moderation.reports.quickActions') || [];

        // Shows the explanation header
        console.log(`⚡ ${locale.prompts.quickActionsHeader}.\n`);

        // Shows the select menu, with the status of each sanction
        const action = await select({
            message: `${locale.prompts.selectQuickAction}:`,
            choices: [
                ...quickActionTypes.map(type => ({ name: `${quickActions.includes(type) ? '🟢' : '🔴'} ${locale.prompts.quickActionNames[type]}`, value: type })),
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // Enables or disables the sanction (keeping the original order)
        await client.functions.db.setConfig('moderation.reports.quickActions', quickActions.includes(action) ? quickActions.filter(type => type !== action) : quickActionTypes.filter(type => type === action || quickActions.includes(type)));
    };
};

// Submenu to configure the durations of the timeouts that can be applied from the reports
async function timeoutDurationsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current durations
        const timeoutDurations = [...(await client.functions.db.getConfig('moderation.reports.timeoutDurations') || [])];

        // Shows the explanation header
        console.log(`🔇 ${locale.prompts.timeoutDurationsHeader}.\n`);

        // Shows the current durations, or that there are none
        console.log(timeoutDurations.length > 0 ? timeoutDurations.map(duration => `  • ${client.functions.utils.formatDuration(duration)}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Declares the choices
        const choices = [];

        // Adds the choice to add a duration, if there are less than 25 (the limit of Discord for a select menu)
        if (timeoutDurations.length < 25) choices.push({ name: `➕ ${locale.prompts.addDuration}`, value: 'add' });

        // Adds the choice to remove a duration, if there is any
        if (timeoutDurations.length > 0) choices.push({ name: `➖ ${locale.prompts.removeDuration}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // If the user wants to add a duration
        if (action === 'add') {

            // Asks for the duration in minutes (up to 28 days minus a minute, as Discord does not allow longer timeouts)
            const minutes = await askNumber(locale.prompts.enterDuration, undefined, 1, 40319);

            // Adds it, if it was not already on the list
            if (!timeoutDurations.includes(minutes * 60000)) await client.functions.db.setConfig('moderation.reports.timeoutDurations', [...timeoutDurations, minutes * 60000].sort((a, b) => a - b));

        // If the user wants to remove a duration
        } else {

            // Asks for the duration to remove
            const duration = await select({
                message: `${locale.prompts.selectDurationToRemove}:`,
                choices: [...timeoutDurations.map(duration => ({ name: client.functions.utils.formatDuration(duration), value: duration })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (duration !== 'return') await client.functions.db.setConfig('moderation.reports.timeoutDurations', timeoutDurations.filter(otherDuration => otherDuration !== duration));
        };
    };
};

// Submenu to configure the templates of the replies to the reporters
async function replyTemplatesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current templates
        const replyTemplates = [...(await client.functions.db.getConfig('moderation.reports.replyTemplates') || [])];

        // Shows the explanation header
        console.log(`💬 ${locale.prompts.replyTemplatesHeader}.\n`);

        // Shows the current templates, or that there are none
        console.log(replyTemplates.length > 0 ? replyTemplates.map(template => `  • ${template}`).join('\n') + '\n' : `  ${getSharedLocale().emptyList}\n`);

        // Declares the choices
        const choices = [];

        // Adds the choice to add a template, if there are less than 24 (as the select menu of the reports also has the option to write a custom message)
        if (replyTemplates.length < 24) choices.push({ name: `➕ ${locale.prompts.addTemplate}`, value: 'add' });

        // Adds the choice to remove a template, if there is any
        if (replyTemplates.length > 0) choices.push({ name: `➖ ${locale.prompts.removeTemplate}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // If the user wants to add a template
        if (action === 'add') {

            // Asks for the text of the template
            const template = (await input({
                message: `${locale.prompts.enterTemplate}:`,
                validate: value => value.trim().length === 0 ? getSharedLocale().emptyValue : value.trim().length > 1500 ? locale.prompts.templateTooLong : true
            })).trim();

            // Adds it, if it was not already on the list
            if (!replyTemplates.includes(template)) await client.functions.db.setConfig('moderation.reports.replyTemplates', [...replyTemplates, template]);

        // If the user wants to remove a template
        } else {

            // Asks for the template to remove
            const index = await select({
                message: `${locale.prompts.selectTemplateToRemove}:`,
                choices: [...replyTemplates.map((template, index) => ({ name: client.functions.utils.truncate(template, 80), value: index })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Removes it, if one was selected
            if (index !== 'return') await client.functions.db.setConfig('moderation.reports.replyTemplates', replyTemplates.filter((template, otherIndex) => otherIndex !== index));
        };
    };
};

// Submenu to configure the automatic moderation when several members report the same message or member
async function autoModerationMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current settings
        const autoModeration = await client.functions.db.getConfig('moderation.reports.autoModeration');

        // Stores the settings of the messages and of the members
        const { messages, members } = autoModeration;

        // Function to generate the text of a duration in minutes (or the disabled status, if it is 0)
        const durationText = async milliseconds => milliseconds > 0 ? await client.functions.utils.parseLocale(locale.prompts.minutesText, { minutes: milliseconds / 60000 }) : client.locale.status.disabled;

        // Shows the explanation header
        console.log(`🤖 ${locale.prompts.autoModerationHeader}.\n`);

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: `💬 ${locale.prompts.messagesAutoModeration}: ${getStatusText(messages.enabled)}`, value: 'messages.enabled' },
                { name: `   👥 ${locale.prompts.threshold}: ${messages.threshold}`, value: 'messages.threshold' },
                { name: `   🧹 ${locale.prompts.deleteMessage}: ${getStatusText(messages.deleteMessage)}`, value: 'messages.deleteMessage' },
                { name: `   🔇 ${locale.prompts.timeoutDuration}: ${await durationText(messages.timeoutDuration)}`, value: 'messages.timeoutDuration' },
                { name: `👤 ${locale.prompts.membersAutoModeration}: ${getStatusText(members.enabled)}`, value: 'members.enabled' },
                { name: `   👥 ${locale.prompts.threshold}: ${members.threshold}`, value: 'members.threshold' },
                { name: `   ⏱️  ${locale.prompts.timeWindow}: ${await durationText(members.timeWindow)}`, value: 'members.timeWindow' },
                { name: `   🔇 ${locale.prompts.timeoutDuration}: ${await durationText(members.timeoutDuration)}`, value: 'members.timeoutDuration' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // If the user wants to return, returns to the reports menu
        if (action === 'return') return;

        // Stores the kind of report and the setting to change
        const [kind, setting] = action.split('.');

        // Stores the config path of the setting
        const configPath = `moderation.reports.autoModeration.${kind}.${setting}`;

        // Depending on the setting
        switch (setting) {

            // If it is a status, toggles it
            case 'enabled':
            case 'deleteMessage':

                // Switches the setting
                await client.functions.db.setConfig(configPath, !autoModeration[kind][setting]);

                // Exits the switch
                break;

            // If it is the amount of reports, asks for it
            case 'threshold':

                // Asks for the threshold and stores it
                await client.functions.db.setConfig(configPath, await askNumber(locale.prompts.enterThreshold, autoModeration[kind].threshold, 2));

                // Exits the switch
                break;

            // If it is the time window, asks for it in minutes and stores it in milliseconds
            case 'timeWindow':

                // Asks for the time window and stores it
                await client.functions.db.setConfig(configPath, await askNumber(locale.prompts.enterAutoModerationTimeWindow, autoModeration[kind].timeWindow / 60000, 1) * 60000);

                // Exits the switch
                break;

            // If it is the duration of the timeout, asks for it in minutes (up to 28 days minus a minute, and 0 to disable it only for the messages) and stores it in milliseconds
            case 'timeoutDuration':

                // Asks for the duration of the timeout and stores it
                await client.functions.db.setConfig(configPath, await askNumber(kind === 'messages' ? locale.prompts.enterOptionalTimeoutDuration : locale.prompts.enterDuration, autoModeration[kind].timeoutDuration / 60000, kind === 'messages' ? 0 : 1, 40319) * 60000);

                // Exits the switch
                break;
        };
    };
};
