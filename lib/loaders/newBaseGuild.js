// Imports the system loader
import { loadSystem } from 'helpbot/loaders';

// Exports a function to load a new base guild
export async function newBaseGuild(guild) {

    try {

        // Stores the new base guild
        const baseGuildId = await client.functions.db.setConfig('system.baseGuildId', guild.id);

        // Resets the invite code
        await client.functions.db.setConfig('system.inviteCode', '');

        // Loads the base guild on memory
        client.baseGuild = await client.guilds.cache.get(baseGuildId);

        // Starts the system
        await loadSystem(client.locale.lib.loaders.system);

    } catch (error) {

        // Sends an error message to the console
        logger.error(error.stack);
    };
};
