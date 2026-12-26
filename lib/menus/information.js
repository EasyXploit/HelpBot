// Imports the necessary libraries
import { select } from '@inquirer/prompts';          // Prompts of the console
import { clearConsole } from './shared/utils.js';    // Shared functions of the menus
import Table from 'cli-table3';                      // Tables of the console

// Stores the name of the menu
const menuName = new URL(import.meta.url).pathname.split('/').pop().replace('.js', '');

// Exports a default function
export default async (beforeError) => {

    // Stores the translations of the bot (when the menu is shown, so a change of language is applied without restarting)
    const locale = client.locale.lib.menus[menuName];

    try {

        // Cleans the console and shows the logo
        await clearConsole();

        // Shows an error message if one occurred
        if (beforeError) console.log(`❌ ${locale.errorMessage}.\n`);

        // Shows the stack of the error, if not in production
        if (beforeError && process.env.NODE_ENV !== 'production') logger.error(`${beforeError.stack}\n`);

        // Creates a table for the information about the bot
        const botInfoTable = new Table({
            head: [
                {
                    content: locale.appInfo.header,
                    colSpan: 2
                }
            ],
            colWidths: [30, 40]
        });

        // Loads the repository configuration
        const packageConfig = require('./package.json');

        // Obtains and parses the repository URL
        const repoUrl = packageConfig.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');

        // Stores the local configuration from the configuration file
        const localConfig = require(client.functions.utils.configFile());

        // Loads the target language from the environment variables, or from the local configuration
        let currentLocale = process.env.LOCALE && process.env.LOCALE.length > 0 ? process.env.LOCALE : localConfig.locale;

        // Adds rows to the information about the bot table
        botInfoTable.push(
            [ locale.appInfo.appVersion, packageConfig.version ],
            [ locale.appInfo.appAuthor, packageConfig.author ],
            [ locale.appInfo.repoUrl, repoUrl ],
            [ locale.appInfo.license, packageConfig.license ],
            [ locale.appInfo.appName, client.user.username],
            [ locale.appInfo.appId, client.user.id ],
            [ locale.appInfo.language, currentLocale ],
            [ locale.appInfo.uptime, await client.functions.utils.msToTime(client.uptime) ],
            [ locale.appInfo.connectionStatus, client.user.presence.status ],
            [ locale.appInfo.activityType, client.user.presence.activities[0].type ],
            [ locale.appInfo.activityName, client.user.presence.activities[0].name ]
        );

        // Displays the information about the bot table
        console.log(botInfoTable.toString());

        // Creates a table for the information about the managed guild
        const homeGuildTable = new Table({
            head: [
                {
                    content: locale.guildInfo.header,
                    colSpan: 2
                }
            ],
            colWidths: [30, 40]
        });

        // Stores the members of the managed guild
        const managedGuildMembers = client.baseGuild.members.cache;

        // Adds rows to the managed guild table
        homeGuildTable.push(
            [ locale.guildInfo.guildName, client.baseGuild.name ],
            [ locale.guildInfo.guildId, client.baseGuild.id ],
            [ locale.guildInfo.availability, client.baseGuild.available ? locale.guildInfo.guildAvailable : locale.guildInfo.guildNotAvailable ],
            [ locale.guildInfo.totalMembers, managedGuildMembers.size ],
            [ locale.guildInfo.onlineMembers, managedGuildMembers.filter(member => member.presence && member.presence.status !== 'offline').size ],
            [ locale.guildInfo.humanMembers, managedGuildMembers.filter(member => member.presence && !member.user.bot).size ],
            [ locale.guildInfo.botMembers, managedGuildMembers.filter(member => member.presence && member.user.bot).size ]
        );

        // Displays the information about the managed guild table
        console.log(homeGuildTable.toString());

        // Creates a table for the information about the databases
        const databasesTable = new Table({
            head: [
                {
                    content: locale.databasesInfo.header,
                    colSpan: 2
                }
            ],
            colWidths: [30, 40]
        });

        // Gets the profiles from the database
        const profilesData = await client.functions.db.getData('profile');

        // Adds up the messages of all the members
        const totalMessages = profilesData.reduce((total, profile) => total + profile.stats.messagesCount, 0);

        // Adds up the voice time of all the members
        const totalVoiceTime = profilesData.reduce((total, profile) => total + profile.stats.aproxVoiceTime, 0);

        // Formats the total voice time
        const parsedTotalVoiceTime = totalVoiceTime > 0 ? `${await client.functions.utils.msToTime(totalVoiceTime)}` : '00:00:00';

        // Adds up the experience of all the members
        const totalExperience = profilesData.reduce((total, profile) => total + profile.stats.experience, 0);

        // Adds up the warnings of all the members
        const totalWarns = profilesData.reduce((total, profile) => total + profile.moderationLog.warnsHistory.length, 0);

        // Counts the bans
        const totalBans = client.baseGuild.bans.cache.size;

        // Counts the timeouts
        const totalTimeouts = (await client.functions.db.getData('timeout')).length;

        // Counts the polls
        const totalPolls = (await client.functions.db.getData('poll')).length;

        // Gets the scheduled messages
        const scheduledMessagesData = await client.functions.db.getConfig('scheduledMessages.configuredMessages');

        // Adds rows to the information about the databases table
        databasesTable.push(
            [ locale.databasesInfo.storedProfiles, profilesData.length ],
            [ locale.databasesInfo.totalMessages, totalMessages ],
            [ locale.databasesInfo.totalVoice, parsedTotalVoiceTime ],
            [ locale.databasesInfo.totalExperience, totalExperience ],
            [ locale.databasesInfo.totalWarns, totalWarns ],
            [ locale.databasesInfo.totalBans, totalBans ],
            [ locale.databasesInfo.totalTimeouts, totalTimeouts ],
            [ locale.databasesInfo.totalPolls, totalPolls ],
            [ locale.databasesInfo.totalScheduledMessages, scheduledMessagesData ? scheduledMessagesData.length : 0 ]
        );

        // Displays the information about the databases table
        console.log(databasesTable.toString());

        // Shows the select menu
        global.currentPrompt = select({
            message: `${locale.promptMessage}:`,
            choices: [
                {
                    name: `🔄 ${locale.choices.refresh}`,
                    value: 'refresh'
                },
                {
                    name: `↩️  ${locale.choices.return}`,
                    value: 'return'
                }
            ]
        });

        // When the user selects an option
        global.currentPrompt.then(async (result) => {

            // When the user selects an option
            switch (result) {

                // If the user wants to refresh the menu
                case 'refresh':

                    // Shows the information menu again
                    await client.functions.menus.information();

                    // Exits the switch
                    break;

                // If the user wants to go back to the main menu
                case 'return':

                    // Shows the main menu
                    await client.functions.menus.main();

                    // Exits the switch
                    break;
            };

        // When an error occurs
        }).catch(async (error) => {

            // Runs this menu again, passing the error
            await client.functions.menus[menuName](error);
        });

    } catch (error) {

        // Logs an error message
        logger.error(`An error occurred while loading the menu: ${error.stack}`);

        // Goes back to the main menu with the error if this menu already failed to load, so it does not get stuck trying to load it again
        if (beforeError) await client.functions.menus.main(error);

        // Runs this menu again, passing the error
        else await client.functions.menus[menuName](error);
    };
};
