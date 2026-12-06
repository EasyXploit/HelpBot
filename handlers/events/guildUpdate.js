// Exports the event management function
export default async (oldGuild, newGuild) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (newGuild.id !== client.baseGuild.id) return;

        // Stores the features that the server has gained, and aborts if its features and its level of boosts have not changed
        const gained = newGuild.features.filter(feature => !oldGuild.features.includes(feature));
        const lost = oldGuild.features.filter(feature => !newGuild.features.includes(feature));
        if (gained.length === 0 && lost.length === 0 && oldGuild.premiumTier === newGuild.premiumTier) return;

        // Applies the images that were waiting for a level of boosts, and applies again the animated ones if the server can now animate them
        const force = [];
        if (gained.includes('ANIMATED_ICON')) force.push('guildIcon');
        if (gained.includes('ANIMATED_BANNER')) force.push('guildBanner');
        await client.functions.images.sync({ force: force });

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.eventError(error, 'guildUpdate');
    };
};
