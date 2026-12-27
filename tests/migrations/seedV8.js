// Generates the files of version 8 (its configuration and its databases in JSON), as the bot would have left them, from the default files of that version
// The settings that are empty by default are filled, and the databases have data of every kind, so the tests can check that everything is imported
// Usage: node tests/migrations/seedV8.js <folder of version 8> <folder where the files are generated> (it also generates "expected.json", with the amount of documents that must be imported)

// Imports the necessary libraries
import fs from 'fs';        // File system
import path from 'path';    // Paths of the files

// Stores the folder of version 8
const appDirectory = path.resolve(process.argv[2]);

// Stores the folder where the files are generated
const outputDirectory = path.resolve(process.argv[3]);

// Function to generate an ID of Discord, with a number to tell them apart
const id = number => `1000000000000000${String(number).padStart(2, '0')}`;

// Stores the ID of the bot
const botId = '800000000000000001';

// Stores a token that contains it (the first part of a token is the ID of the bot, in base64)
const token = `${Buffer.from(botId).toString('base64')}.seed.token`;

// Function to read a default configuration file of version 8
const readConfig = name => JSON.parse(fs.readFileSync(path.join(appDirectory, 'configs', `${name}.json`), 'utf8'));

// Declares the configuration files
const configs = {};

// For each default configuration file, reads it
for (const fileName of fs.readdirSync(path.join(appDirectory, 'configs')).filter(fileName => fileName.endsWith('.json'))) configs[fileName.replace('.json', '')] = readConfig(fileName.replace('.json', ''));

// Fills the channels, the roles and the managers of the main configuration, and changes its language
Object.assign(configs.main, { locale: 'es-ES', botManagers: [id(1)], loggingChannel: id(2), reportsChannel: id(3), joinsAndLeavesChannel: id(4), voiceMovesChannel: id(5), voiceMovesExcludedChannels: [id(6)], newMemberRole: id(7), newBotRole: id(8) });

// Fills the base guild and its invitation
Object.assign(configs.dynamic, { homeGuild: id(9), inviteCode: 'seedinvite' });

// Fills the token
configs.token = { key: token };

// Adds roles to the first reward
configs.levelingRewards[0].roles = [id(10)];

// Keeps the roles of the previous rewards
configs.leveling.removePreviousRewards = false;

// Adds a scheduled message to a channel of the guild, with all its settings (the default ones are examples of another guild, which are not imported)
configs.timers.push({ ...configs.timers[0], channelId: id(11) });

// Ignores a command that was renamed in version 9
configs.commands.ignored.chatCommands = ['mute'];

// Stores the databases, with two members with statistics, warnings of the bot and of a moderator (also of a member without statistics), a temporary ban, an active mute and an expired one, a poll and the deliveries of the scheduled messages
const databases = {
    stats: {
        [id(20)]: { experience: 120, level: 3, lastMessage: 1700000000000, aproxVoiceTime: 360000, messagesCount: 42, notifications: { public: false, private: true } },
        [id(21)]: { experience: 5, level: 0, lastMessage: 1700000000000, aproxVoiceTime: 0, messagesCount: 1, notifications: { public: true, private: false } }
    },
    warns: {
        [id(20)]: { seedWarn1: { timestamp: 1700000000000, reason: 'Automatic warning', moderator: botId }, seedWarn2: { timestamp: 1700000001000, reason: 'Manual warning', moderator: id(1) } },
        [id(22)]: { seedWarn3: { timestamp: 1700000002000, reason: 'Warning of a member without statistics', moderator: id(1) } }
    },
    bans: { [id(23)]: { until: 4102444800000 } },
    mutes: { [id(24)]: { until: 4102444800000, moderator: id(1) }, [id(25)]: { until: 1600000000000, moderator: id(1) } },
    polls: { seedPoll: { channel: id(26), message: id(27), author: id(1), title: 'Seed poll', options: '🔵 First\n🔴 Second', expiration: 4102444800000 } },
    timers: { sents: { seedHash: { lastSent: 1700000000000, messageId: id(28) } }, messages: {} }
};

// Creates the folder of the configuration files
fs.mkdirSync(path.join(outputDirectory, 'configs'), { recursive: true });

// Creates the folder of the databases
fs.mkdirSync(path.join(outputDirectory, 'storage', 'databases'), { recursive: true });

// Writes the configuration files
for (const [name, content] of Object.entries(configs)) fs.writeFileSync(path.join(outputDirectory, 'configs', `${name}.json`), JSON.stringify(content, null, 4));

// Writes the databases
for (const [name, content] of Object.entries(databases)) fs.writeFileSync(path.join(outputDirectory, 'storage', 'databases', `${name}.json`), JSON.stringify(content, null, 4));

// Writes the amount of documents that must be imported of each model (the expired mute is not imported), and the scheduled message that is sent as an embed, whose text must be the description of the embed (as version 8 sent it)
fs.writeFileSync(path.join(outputDirectory, 'expected.json'), JSON.stringify({ counts: { profile: 3, ban: 1, timeout: 1, poll: 1 }, embedMessage: { channelId: id(11), description: configs.timers[0].content }, reasonTemplates: Object.values(JSON.parse(fs.readFileSync(path.resolve('locales', 'es-ES.json'), 'utf8')).models.config.moderationReasonTemplates) }));

// Shows the generated files
console.log(`Generated ${Object.keys(configs).length} configuration files and ${Object.keys(databases).length} databases of version 8 in "${outputDirectory}"`);
