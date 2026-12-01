// Function to refresh the presence of bot
export default async () => {

    try {

        // Stores the translations
        const locale = client.locale.lib.managers.updatePresence;

        // Stores the presence configuration
        const presenceConfig = await client.functions.db.getConfig('presence');

        // Generates the new string for the activity
        const presenceName = (async () => {

            // Stores a string that will contain the text to show
            let showText = '';

            // If the member count is enabled
            if (presenceConfig.membersCount) {

                // Calculates the members that the guild has
                const membersCount = client.baseGuild.members.cache.filter(member => !member.user.bot).size;

                // Concats the string translated into the result string
                showText += await client.functions.utils.parseLocale(locale.membersCount, { memberCount: membersCount });
            };

            // If the string will have two fields, adds a separator
            if (showText.length > 0 && presenceConfig.showText && presenceConfig.showText.length > 0) showText += ' | '; 

            // If there is additional text to show, concats it
            if (presenceConfig.showText && presenceConfig.showText.length > 0) showText += presenceConfig.showText;

            // Returns the result
            return showText;

        })();

        // Stores the text of the activity
        const activityName = await presenceName;

        // Stores the types of activity, as they are saved as text in the configuration but Discord expects their number
        const activityTypes = {
            PLAYING: discord.ActivityType.Playing,
            STREAMING: discord.ActivityType.Streaming,
            LISTENING: discord.ActivityType.Listening,
            WATCHING: discord.ActivityType.Watching,
            CUSTOM: discord.ActivityType.Custom,
            COMPETING: discord.ActivityType.Competing
        };

        // Updates the presence of the bot (without activity if there is no text to show, as Discord does not allow empty activities)
        await client.user.setPresence({
            status: presenceConfig.status,
            activities: activityName.length > 0 ? [{
                name: activityName,
                type: activityTypes[presenceConfig.type] ?? discord.ActivityType.Watching,
                url: presenceConfig.type === 'STREAMING' && presenceConfig.streamingURL ? presenceConfig.streamingURL : undefined
            }] : []
        });

    } catch (error) {

        // If the members could not be obtained due to a temporary error, aborts
        if (error.toString().includes('Members didn\'t arrive in time')) return;

        // Records the error
        logger.error(error.stack);
    };
};
