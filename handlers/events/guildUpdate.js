// Exports the event management function
export default async (oldGuild, newGuild) => {

    try {

        // Checks if the bot is ready to handle events
        if (!global.readyStatus) return;

        // Aborts if it is not an event from the base guild
        if (newGuild.id !== client.baseGuild.id) return;

        // Stores the features that the server has gained
        const gained = newGuild.features.filter(feature => !oldGuild.features.includes(feature));

        // Stores the features that the server has lost
        const lost = oldGuild.features.filter(feature => !newGuild.features.includes(feature));

        // Aborts if its features and its level of boosts have not changed
        if (gained.length === 0 && lost.length === 0 && oldGuild.premiumTier === newGuild.premiumTier) return;

        // Creates an array to store the places whose images have to be applied again
        const force = [];

        // Applies again the icon if the server can now animate it
        if (gained.includes('ANIMATED_ICON')) force.push('guildIcon');

        // Applies again the banner if the server can now animate it
        if (gained.includes('ANIMATED_BANNER')) force.push('guildBanner');

        // Applies the images that were waiting for a level of boosts, and the ones that have to be applied again
        await client.functions.images.sync({ force: force });

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.eventError(error, 'guildUpdate');
    };
};
