// Imports the configuration and the data of version 8 (which stored them in JSON files) into the database of version 9
// It is not a migration ("migrate-mongo" only applies the files of the parent folder), as it creates the documents with the current models, so it runs after all the migrations
// It can be removed when updating directly from version 8 is no longer supported (for example, in version 10, which would require updating to version 9 first)

// Imports the necessary libraries
import fs from 'fs';                                       // File system
import path from 'path';                                   // Paths of the files
import { pathToFileURL } from 'url';                       // Function to convert paths into URLs, to import the models
import { createBackup, restoreBackup } from '../../lib/db/backups.js';    // Functions to make and restore the backups of the database
import configFile from '../../lib/utils/configFile.js';    // Path of the local configuration file

// Stores the configuration files of version 8 (in "configs")
const CONFIG_FILES = ['automodFilters', 'automodRules', 'bannedWords', 'colors', 'commands', 'dynamic', 'errorTracker', 'leveling', 'levelingRewards', 'logging', 'main', 'moderation', 'presence', 'timers', 'token'];

// Stores the databases of version 8 (in "storage/databases")
const DATABASE_FILES = ['bans', 'mutes', 'polls', 'stats', 'timers', 'warns'];

// Stores the values of version 8 that are not imported on purpose, as version 9 has nothing equivalent (by file and path, where "*" is any key)
export const IGNORED_VALUES = [
    'stats.*.lastMessage',                 // Moment of the last message that gave experience, which only limits the next reward
    'db_timers.*',                         // Deliveries of the scheduled messages, whose identifiers change in version 9 (so they are only sent again a bit earlier)
    'commands.chatCommands.run.*',         // Command that no longer exists
    'commands.chatCommands.mute.*',        // Settings of the command of the timeouts, which are imported into "timeout"
    'commands.chatCommands.unmute.*'       // Settings of the command that removes the timeouts, which are imported into "untimeout"
];

// Stores the commands that were renamed in version 9
const RENAMED_COMMANDS = { mute: 'timeout', unmute: 'untimeout' };

// Stores the commands that no longer exist in version 9
const REMOVED_COMMANDS = ['run'];

// Stores the records of version 8 that were renamed in version 9
const RENAMED_RECORDS = { mutedMember: 'timeoutedMember', unmutedMember: 'untimeoutedMember' };

// Stores the filters of version 8 that were renamed in version 9
const RENAMED_FILTERS = { swearWords: 'bannedWords' };

// Stores the channel of the scheduled messages of the example file of version 8, so its example messages are not imported
const EXAMPLE_TIMERS_CHANNEL = '916413649504047204';

// Stores the longest timeout that Discord allows (28 days), in milliseconds
const MAX_TIMEOUT = 2419200000;

// Function to find the folder of version 8 (the one of the bot, or the one of the V8_DIRECTORY environment variable), that returns it, or null if there is none
export function findV8Directory() {

    // Stores the folders where it can be
    const candidates = [process.env.V8_DIRECTORY, '.'].filter(directory => directory && directory.length > 0).map(directory => path.resolve(directory));

    // Returns the first one that has the main configuration file of version 8
    return candidates.find(directory => fs.existsSync(path.join(directory, 'configs', 'main.json'))) || null;
};

// Function to read the files of version 8, by name (the databases have "db_" before their name)
function readV8Files(directory) {

    // Declares the files
    const files = {};

    // For each configuration file
    for (const name of CONFIG_FILES) {

        // Stores its path
        const filePath = path.join(directory, 'configs', `${name}.json`);

        // Reads it, if it exists
        if (fs.existsSync(filePath)) files[name] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    };

    // For each database file
    for (const name of DATABASE_FILES) {

        // Stores its path
        const filePath = path.join(directory, 'storage', 'databases', `${name}.json`);

        // Reads it, if it exists
        if (fs.existsSync(filePath)) files[`db_${name}`] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    };

    // Returns the files
    return files;
};

// Function to list the values of the last level of an object, by their path
function listLeaves(value, prefix, leaves = []) {

    // Adds the value, if it is not an object (or array) with content
    if (!value || typeof value !== 'object' || Object.keys(value).length === 0) return leaves.push(prefix), leaves;

    // Adds the values of each of its keys
    for (const key of Object.keys(value)) listLeaves(value[key], `${prefix}.${key}`, leaves);

    // Returns the list
    return leaves;
};

// Function to convert the files of version 8 into the documents of version 9, that also returns the values that were not imported
// It does not need the database, so it is also used by the tests
export function convertV8Files(files, { now = Date.now() } = {}) {

    // Stores the paths of the values that have been read
    const used = new Set();

    // Stores the warnings to show
    const warnings = [];

    // Function to read a value of a file, marking it (and everything inside it) as used
    const read = (name, keyPath) => {

        // Marks it as used
        used.add(keyPath ? `${name}.${keyPath}` : name);

        // Returns the value
        return keyPath ? keyPath.split('.').reduce((value, key) => value !== undefined && value !== null ? value[key] : undefined, files[name]) : files[name];
    };

    // Stores the token, if any
    const token = read('token', 'key') ? String(read('token', 'key')) : null;

    // Stores the ID of the bot, which is the first part of the token (in base64), so its actions are recognized
    const botId = token ? Buffer.from(token.split('.')[0], 'base64').toString() : null;

    // Stores whether the ID was obtained
    const validBotId = botId && /^\d+$/.test(botId) ? botId : null;

    // Declares the configuration documents, by their type
    const configs = {};

    // Generates the system configuration (version 8 had no modules, so the ones of the features that it had are enabled)
    configs.system = {
        discordToken: token || undefined,
        baseGuildId: read('dynamic', 'homeGuild') || undefined,
        inviteCode: read('dynamic', 'inviteCode') || undefined,
        botManagers: read('main', 'botManagers') || [],
        pingMsTreshold: read('main', 'pingTreshold'),
        modules: {
            moderation: true,
            engagement: true,
            greetings: !!(read('main', 'newMemberRole') || read('main', 'newBotRole')),
            polls: true,
            utilities: true,
            scheduledMessages: false
        }
    };

    // Generates the configuration of the welcomes
    configs.welcomes = {
        newMemberMode: read('main', 'newMemberMode'),
        newMemberRoleId: read('main', 'newMemberRole') || undefined,
        newBotRoleId: read('main', 'newBotRole') || undefined
    };

    // Stores the default channel of the records
    const defaultChannelId = read('main', 'loggingChannel') || '';

    // Stores the channel of the joins and leaves
    const joinsChannelId = read('main', 'joinsAndLeavesChannel') || '';

    // Stores the channel of the voice moves
    const voiceMovesChannelId = read('main', 'voiceMovesChannel') || '';

    // Generates the configuration of the records
    configs.logging = { defaultChannelId: defaultChannelId };

    // For each record of version 8
    for (const [record, enabled] of Object.entries(read('logging') || {})) {

        // Stores its own channel, if it had one (the joins and leaves and the voice moves had their own channels)
        const channelId = ['memberJoined', 'botJoined', 'memberLeaved'].includes(record) ? joinsChannelId : record === 'voiceMoves' ? voiceMovesChannelId : '';

        // Stores it, enabled only if it has a channel to be sent to
        configs.logging[RENAMED_RECORDS[record] || record] = { enabled: !!enabled && (channelId || defaultChannelId).length > 0, channelId: channelId };
    };

    // Generates the configuration of the moderation
    configs.moderation = {
        kickOnBadUsername: read('moderation', 'kickOnBadUsername'),
        newMemberForbiddenNames: read('moderation', 'newMemberForbiddenNames'),
        includeBannedWords: read('moderation', 'includeBannedWords'),
        newMemberTimeDelimiter: read('moderation', 'newMemberTimeDelimiter'),
        newInfractorBanDuration: read('moderation', 'newSpammerMemberBanDuration'),
        attachFilteredMessages: read('moderation', 'attachFilteredMessages'),
        messageHistorySize: read('main', 'messageHistorySize'),
        voiceMovesExcludedChannels: read('main', 'voiceMovesExcludedChannels'),
        bannedWords: read('bannedWords'),
        reports: { enabled: !!read('main', 'reportsChannel'), channelId: read('main', 'reportsChannel') || '' },
        filters: {}
    };

    // Stores the rules of the automatic moderation, with the mutes as timeouts (which can not last more than 28 days)
    configs.moderation.automodRules = (read('automodRules') || []).map(rule => {

        // Returns the rule as it was, if it is not a mute
        if (rule.action !== 'mute') return rule;

        // Warns if the duration is shortened
        if (rule.duration > MAX_TIMEOUT) warnings.push(`A rule of the automatic moderation muted for longer than 28 days, which is the longest timeout that Discord allows, so it was shortened to 28 days`);

        // Returns it as a timeout
        return { ...rule, action: 'timeout', duration: Math.min(rule.duration, MAX_TIMEOUT) };
    });

    // For each filter of version 8
    for (const [filter, settings] of Object.entries(read('automodFilters') || {})) configs.moderation.filters[RENAMED_FILTERS[filter] || filter] = settings;

    // Stores whether the roles of the previous rewards were removed when reaching a new one
    const removePreviousRewards = read('leveling', 'removePreviousRewards') !== false;

    // Generates the configuration of the leveling
    configs.leveling = {
        rewardMessages: read('leveling', 'rewardMessages'),
        rewardVoice: read('leveling', 'rewardVoice'),
        notifyLevelUpOnChat: read('leveling', 'notifylevelUpOnChat'),
        notifyLevelUpOnVoice: read('leveling', 'notifylevelUpOnVoice'),
        wontEarnXP: read('leveling', 'wontEarnXP'),
        nonXPChannels: read('leveling', 'nonXPChannels'),
        XPGainInterval: read('leveling', 'XPGainInterval'),
        minimumTimeBetweenMessages: read('leveling', 'minimumTimeBetweenMessages'),
        minimumXpReward: read('leveling', 'minimumXpReward'),
        maximumXpReward: read('leveling', 'maximumXpReward'),
        preserveStats: read('leveling', 'preserveStats'),
        rewards: (read('levelingRewards') || []).filter(reward => reward.roles && reward.roles.length > 0).map(reward => ({ requiredLevel: reward.requiredLevel, roles: reward.roles, keptRoles: removePreviousRewards ? [] : [...reward.roles] }))
    };

    // Generates the configuration of the presence
    configs.presence = {
        showText: read('presence', 'name'),
        membersCount: read('presence', 'membersCount'),
        status: read('presence', 'status'),
        type: read('presence', 'type')
    };

    // Generates the configuration of the colors
    configs.colors = read('colors') || {};

    // Generates the configuration of the commands
    configs.commands = { forceNameLocale: read('commands', 'forceNameLocale') || undefined, ignored: {} };

    // For each type of command
    for (const commandType of ['chatCommands', 'messageCommands', 'userCommands']) {

        // Declares the commands of the type
        configs.commands[commandType] = {};

        // For each command of version 8 of that type
        for (const [commandName, settings] of Object.entries(files.commands && files.commands[commandType] ? files.commands[commandType] : {})) {

            // Omits it, if it no longer exists
            if (REMOVED_COMMANDS.includes(commandName)) continue;

            // Stores its name in version 9
            const newName = commandType === 'chatCommands' && RENAMED_COMMANDS[commandName] ? RENAMED_COMMANDS[commandName] : commandName;

            // Stores its settings (the ones that version 9 does not have are discarded when the document is generated)
            configs.commands[commandType][newName] = { ...settings };

            // Marks each of its settings as used, unless the command was renamed or no longer exists (so they are reported)
            if (newName === commandName) for (const setting of Object.keys(settings)) used.add(`commands.${commandType}.${commandName}.${setting}`);
        };

        // Stores the ignored commands, with their names in version 9
        configs.commands.ignored[commandType] = (read('commands', `ignored.${commandType}`) || []).map(commandName => commandType === 'chatCommands' && RENAMED_COMMANDS[commandName] ? RENAMED_COMMANDS[commandName] : commandName);
    };

    // Stores the scheduled messages, without the examples of version 8
    const timers = (read('timers') || []).filter(timer => timer.channelId !== EXAMPLE_TIMERS_CHANNEL);

    // Generates the configuration of the scheduled messages
    configs.scheduledMessages = {
        configuredMessages: timers.map(timer => {

            // Stores whether it was sent as an embed, in which case version 8 used its text as the description of the embed (and only used its color, title, footer and fields)
            const isEmbed = !!(timer.embed && timer.embed.enabled);

            // Returns the scheduled message (with "#" before the color of the embed, as the menu of version 9 writes it)
            return {
                enabled: true,
                channelId: timer.channelId,
                interval: timer.interval,
                weekDays: timer.weekDays,
                minimumMessagesSinceLast: timer.minimumMessagesSinceLast,
                content: !isEmbed && timer.content ? timer.content : undefined,
                embed: isEmbed ? {
                    color: timer.embed.color && /^[0-9A-Fa-f]{6}$/.test(timer.embed.color) ? `#${timer.embed.color}` : timer.embed.color || undefined,
                    title: timer.embed.title || undefined,
                    description: timer.content || undefined,
                    footer: timer.embed.footer || undefined,
                    fields: (timer.embed.fields || []).filter(field => field.name && field.value).slice(0, 25).map(field => ({ name: field.name, value: field.value, inline: !!field.inline }))
                } : undefined,
                actionRows: timer.linkButton && timer.linkButton.label && timer.linkButton.url ? [{ buttons: [{ label: timer.linkButton.label, emoji: timer.linkButton.emoji || undefined, url: timer.linkButton.url }] }] : []
            };
        })
    };

    // Enables the module of the scheduled messages, if they were enabled and there is any
    configs.system.modules.scheduledMessages = read('main', 'timers') !== false && timers.length > 0;

    // Declares the data documents, by their model
    const data = { profile: [], ban: [], timeout: [], poll: [] };

    // Stores the statistics of the members
    const stats = read('db_stats') || {};

    // Stores the warnings of the members
    const warns = read('db_warns') || {};

    // For each member with statistics or warnings
    for (const userId of new Set([...Object.keys(stats), ...Object.keys(warns)])) {

        // Stores its statistics
        const memberStats = stats[userId] || {};

        // Adds its profile
        data.profile.push({
            userId: userId,
            stats: { experience: memberStats.experience, level: memberStats.level, aproxVoiceTime: memberStats.aproxVoiceTime, messagesCount: memberStats.messagesCount },
            notifications: memberStats.notifications,
            moderationLog: {
                warnsHistory: Object.entries(warns[userId] || {}).map(([warnId, warn]) => ({
                    warnId: warnId,
                    timestamp: warn.timestamp,
                    reason: warn.reason,
                    executor: warn.moderator && warn.moderator !== validBotId ? { type: 'member', memberId: warn.moderator } : { type: 'system' }
                }))
            }
        });

        // Marks the statistics that are imported as used
        for (const key of ['experience', 'level', 'aproxVoiceTime', 'messagesCount', 'notifications']) used.add(`db_stats.${userId}.${key}`);
    };

    // Marks the warnings as used
    used.add('db_warns');

    // For each temporary ban
    for (const [userId, ban] of Object.entries(read('db_bans') || {})) data.ban.push({ userId: userId, moderatorId: ban.moderator || validBotId || 'unknown', untilTimestamp: ban.until });

    // For each mute that has not expired yet (the expired ones were already removed by Discord), adds a timeout
    for (const [userId, mute] of Object.entries(read('db_mutes') || {})) if (mute.until > now) data.timeout.push({ userId: userId, moderatorId: mute.moderator || validBotId || 'unknown', untilTimestamp: mute.until });

    // For each poll
    for (const [pollId, poll] of Object.entries(read('db_polls') || {})) data.poll.push({ pollId: pollId, channelId: poll.channel, messageId: poll.message, authorId: poll.author, title: poll.title, options: poll.options, expirationTimestamp: poll.expiration });

    // Stores the local settings (the language and the error tracker, which version 9 keeps in its local configuration file)
    const localSettings = {
        locale: read('main', 'locale'),
        errorTracking: files.errorTracker ? { enabled: !!read('errorTracker', 'enabled'), sentryDSN: read('errorTracker', 'sentry.dsn') || '', tracesSampleRate: read('errorTracker', 'sentry.tracesSampleRate') } : null
    };

    // Function to know if a path matches a pattern of the ignored values
    const isIgnored = valuePath => IGNORED_VALUES.some(pattern => new RegExp(`^${pattern.split('.').map(part => part === '*' ? '[^.]+' : part.replace(/[$()+?[\\\]^{|}]/g, '\\$&')).join('\\.')}(\\.|$)`).test(valuePath));

    // Stores the values of the files that were not read nor are ignored on purpose
    const notImported = Object.keys(files).flatMap(name => listLeaves(files[name], name)).filter(valuePath => ![...used].some(usedPath => valuePath === usedPath || valuePath.startsWith(`${usedPath}.`)) && !isIgnored(valuePath));

    // Returns the documents, the local settings, the values that were not imported and the warnings
    return { configs: configs, data: data, localSettings: localSettings, notImported: notImported, warnings: warnings };
};

// Function to generate a document of a model, discarding the values that do not pass its validation or that the model does not have (which are returned)
async function buildDocument(Model, content) {

    // Declares the discarded values
    const discarded = [];

    // Tries to validate the document, discarding the values that do not pass the validation, up to a limit of attempts
    for (let attempt = 0; attempt < 50; attempt++) {

        // Generates the document
        const document = new Model(content);

        // Validates it, storing the error if it is not valid
        const error = await document.validate().then(() => null, validationError => validationError);

        // If it is valid
        if (!error) {

            // Stores the values of the content that the document does not have, as version 9 does not have them
            const unknown = listLeaves(content, '').map(valuePath => valuePath.slice(1)).filter(valuePath => valuePath.split('.').reduce((value, key) => value !== undefined && value !== null ? value[key] : undefined, content) !== undefined && document.get(valuePath) === undefined);

            // Returns it with the discarded and the unknown values
            return { document: document, discarded: [...discarded, ...unknown.map(valuePath => `${valuePath} (version 9 does not have it)`)] };
        };

        // Throws the error, if it is not about the values of the document
        if (!error.errors) throw error;

        // For each value that did not pass the validation
        for (const valuePath of Object.keys(error.errors)) {

            // Stores it as discarded
            discarded.push(`${valuePath} (${error.errors[valuePath].message})`);

            // Deletes it from the content, so the default value is used
            valuePath.split('.').reduce((object, key, index, keys) => {

                // Deletes the value, if it is the last key
                if (index === keys.length - 1 && object) delete object[key];

                // Returns the next level
                return object ? object[key] : undefined;
            }, content);
        };
    };

    // Throws an error, as the document could not be validated
    throw new Error(`A valid document of the model "${Model.modelName}" could not be generated`);
};

// Function to fill the default texts of the moderation configuration in a language, as the models generate them in the language that was loaded when they were first imported
function fillDefaultTexts(moderation, language) {

    // Stores the default texts of the models in the language
    const texts = JSON.parse(fs.readFileSync(path.resolve('locales', `${language}.json`), 'utf8')).models.config;

    // Creates the settings of the reports, if there are none
    if (!moderation.reports) moderation.reports = {};

    // Fills the templates of the replies to the reporters, if there are none
    if (!moderation.reports.replyTemplates) moderation.reports.replyTemplates = Object.values(texts.reportReplyTemplates);

    // Creates the settings of the reasons, if there are none
    if (!moderation.reasons) moderation.reasons = {};

    // Fills the templates of the reasons of the moderation commands, if there are none
    if (!moderation.reasons.templates) moderation.reasons.templates = Object.values(texts.moderationReasonTemplates);

    // Creates the settings of the filters, if there are none
    if (!moderation.filters) moderation.filters = {};

    // For each filter that has a default reason
    for (const [filter, { reason }] of Object.entries(texts.automodFilters)) {

        // Creates its settings, if there are none
        if (!moderation.filters[filter]) moderation.filters[filter] = {};

        // Fills its reason, if it has none
        if (!moderation.filters[filter].reason) moderation.filters[filter].reason = reason;
    };
};

// Function to import the configuration and the data of version 8 into an empty database, which does not change the files of version 8, and restores the database if it fails
// It only imports if the database has no configuration and the files of version 8 are found, so it is only done once
// The local configuration that is already loaded can be provided, so the imported local settings are also changed in it
// Returns the result of the import (the amount of documents of each model, the warnings and the values that were not imported), or nothing if nothing was imported
export default async (db, loadedLocalConfig = null) => {

    // Stores the folder of version 8
    const directory = findV8Directory();

    // Aborts if there is none
    if (!directory) return;

    // Aborts if the database already has configuration, as it was already imported or configured
    if (await db.collection('configs').countDocuments() > 0) return logger.debug(`The files of version 8 were found in "${directory}", but they are not imported because the database already has configuration`);

    // Notifies the import through the console
    logger.info(`The configuration and the data of version 8 were found in "${directory}", so they are going to be imported (the files will not be changed)`);

    // Makes a backup of the database
    const backup = await createBackup(db, 'before-v8-import');

    try {

        // Converts the files of version 8
        const { configs, data, localSettings, notImported, warnings } = convertV8Files(readV8Files(directory));

        // Fills the default texts of the moderation in the language of version 8, if it is available in version 9, as the models were loaded in the current language
        if (configs.moderation && localSettings.locale && fs.existsSync(path.resolve('locales', `${localSettings.locale}.json`))) fillDefaultTexts(configs.moderation, localSettings.locale);

        // Declares the documents to save
        const documents = [];

        // Declares the amount of documents of each model
        const counts = {};

        // For each configuration document
        for (const [configName, content] of Object.entries(configs)) {

            // Imports its model
            const Model = (await import(pathToFileURL(path.resolve('models', 'config', `${configName}.js`)).href)).default;

            // Generates the document, discarding the values that are not valid
            const { document, discarded } = await buildDocument(Model, content);

            // Warns about the discarded values
            if (discarded.length > 0) warnings.push(`These values of the configuration "${configName}" could not be imported: ${discarded.join(', ')}`);

            // Stores the document to save
            documents.push(document);
        };

        // For each model of the data
        for (const [modelName, contents] of Object.entries(data)) {

            // Imports the model
            const Model = (await import(pathToFileURL(path.resolve('models', 'data', `${modelName}.js`)).href)).default;

            // Stores the amount of documents
            counts[modelName] = 0;

            // For each document of the model
            for (const content of contents) {

                // Generates the document, storing the error if it is not valid
                const result = await buildDocument(Model, content).catch(error => ({ error: error }));

                // Warns about it and omits it, if it is not valid
                if (result.error) {

                    // Warns about it
                    warnings.push(`A document of the model "${modelName}" could not be imported: ${result.error.message}`);

                    // Omits it
                    continue;
                };

                // Warns about the discarded values
                if (result.discarded.length > 0) warnings.push(`These values of a document of the model "${modelName}" could not be imported: ${result.discarded.join(', ')}`);

                // Stores the document to save
                documents.push(result.document);

                // Counts it
                counts[modelName]++;
            };
        };

        // Saves all the documents
        for (const document of documents) await document.save();

        // Stores the path of the local configuration file
        const localConfigPath = configFile();

        // Reads the local configuration
        const localConfig = JSON.parse(fs.readFileSync(localConfigPath, 'utf8'));

        // If the language is available in version 9 and it is not the current one
        if (localSettings.locale && localSettings.locale !== localConfig.locale && fs.existsSync(path.resolve('locales', `${localSettings.locale}.json`))) {

            // Imports it
            localConfig.locale = localSettings.locale;

            // Notifies that it will be used from the next start, as the translations are already loaded
            logger.info(`The language of version 8 (${localSettings.locale}) will be used from the next start`);
        };

        // Imports the error tracker, if it was configured in version 8 and it is not configured in version 9
        if (localSettings.errorTracking && localSettings.errorTracking.sentryDSN && (!localConfig.errorTracking || !localConfig.errorTracking.sentryDSN)) localConfig.errorTracking = { ...localConfig.errorTracking, ...localSettings.errorTracking };

        // Saves the local configuration
        fs.writeFileSync(localConfigPath, JSON.stringify(localConfig, null, 4));

        // Changes the imported settings in the local configuration that is already loaded, if it was provided, so they are not overwritten when it is saved
        if (loadedLocalConfig) Object.assign(loadedLocalConfig, { locale: localConfig.locale, errorTracking: localConfig.errorTracking });

        // Shows the warnings
        for (const warning of warnings) logger.warn(warning);

        // Warns about the values that could not be imported, as version 9 has nothing equivalent
        if (notImported.length > 0) logger.warn(`These values of version 8 were not imported, as version 9 has nothing equivalent: ${notImported.join(', ')}`);

        // Notifies the end of the import through the console
        logger.info(`The configuration and the data of version 8 were imported (${Object.keys(configs).length} configurations, ${Object.entries(counts).map(([modelName, count]) => `${count} ${modelName}`).join(', ')}). The files of version 8 were not changed, so they can be kept as a backup`);

        // Returns the result of the import
        return { counts: counts, warnings: warnings, notImported: notImported };

    } catch (error) {

        // Sends the error to the remote error handler
        require('@sentry/node').captureException(error);

        // Shows the error through the console
        logger.error(`The configuration and the data of version 8 could not be imported, so the database is being restored: ${error.stack}`);

        // Restores the database to how it was before the import
        await restoreBackup(db, backup);

        // Stops the bot, as it would start without the configuration of version 8
        logger.error('The database was restored, and the bot will stop. The files of version 8 were not changed');

        // Stops the process
        process.exit(1);
    };
};
