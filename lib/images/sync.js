// Imports the places where the bot can put images
import { TARGETS } from './targets.js';

// Stores whether a synchronization is running, so two of them do not apply the same image at the same time
let running = null;

// Function to put in each place the image that it has to use, if it is not already there (or again, for the places in "force")
export default async ({ targets = Object.keys(TARGETS), force = [] } = {}) => {

    // Waits for the synchronization in progress, and then makes this one
    while (running) await running;
    running = (async () => {

        try {

            // Stores the translations, the settings and the current moment
            const locale = client.locale.lib.images;
            const config = await client.functions.db.getConfig('images');
            const now = Date.now();

            // For each of the places
            for (const target of targets) {

                // Stores the settings of the place, and its properties
                const targetConfig = config[target] || {};
                const definition = TARGETS[target];

                // Deletes the image chosen by hand if it has reached its end
                if (targetConfig.manualImageId && targetConfig.manualUntilTimestamp && targetConfig.manualUntilTimestamp <= now) {
                    await client.functions.db.setConfig(`images.${target}.manualImageId`, '');
                    await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);
                    targetConfig.manualImageId = '';
                };

                // Stores the image that has to be used, and omits the place if there is none, or if it is already applied
                const wanted = client.functions.images.getWanted(targetConfig, now);
                if (!wanted.imageId) {
                    if (targetConfig.pendingReason) await client.functions.db.setConfig(`images.${target}.pendingReason`, '');
                    continue;
                };
                if (wanted.imageId === targetConfig.appliedImageId && !targetConfig.pendingReason && !force.includes(target)) continue;

                // Looks for the image, and omits the place if it no longer exists
                const image = await client.functions.db.getData('image', wanted.imageId);
                if (!image) continue;

                // Stores why the image cannot be applied yet: the bot cannot manage the server, or the server does not have the level of boosts (or the Discovery) that the place needs
                let pendingReason = '';
                if (definition.scope === 'guild' && await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['ManageGuild'])) pendingReason = 'missingPermissions';
                else if (definition.feature && !client.baseGuild.features.includes(definition.feature)) pendingReason = definition.feature === 'DISCOVERABLE' ? 'notDiscoverable' : 'missingBoost';

                // If it cannot be applied, records why (only once) and omits the place, so it is applied when it is possible
                if (pendingReason) {
                    if (targetConfig.pendingReason !== pendingReason) {
                        await client.functions.db.setConfig(`images.${target}.pendingReason`, pendingReason);
                        logger.warn(`The image "${image.name}" could not be applied to ${target} yet (${pendingReason})`);
                    };
                    continue;
                };

                try {

                    // Applies the image (an animated one is uploaded even if the server cannot animate it yet, so it moves when it can)
                    await definition.apply(image.data);

                } catch (error) {

                    // Records the error and omits the place, so it is tried again later
                    logger.warn(`The image "${image.name}" could not be applied to ${target}: ${error.message}`);
                    await client.functions.db.setConfig(`images.${target}.pendingReason`, 'error');
                    continue;
                };

                // Stores the image as applied
                await client.functions.db.setConfig(`images.${target}.appliedImageId`, image.imageId);
                await client.functions.db.setConfig(`images.${target}.pendingReason`, '');

                // Sends a record of the change, with the image
                const fileName = `image.${image.contentType.split('/')[1] || 'png'}`;
                await client.functions.managers.sendLog('imageChanged', 'embed', new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.logging')}`)
                    .setTitle(`🖼️ ${locale.loggingEmbed.title}`)
                    .addFields(
                        { name: locale.loggingEmbed.target, value: locale.targets[target], inline: true },
                        { name: locale.loggingEmbed.image, value: image.name, inline: true },
                        { name: locale.loggingEmbed.source, value: locale.loggingEmbed.reasons[wanted.source], inline: true }
                    )
                    .setImage(`attachment://${fileName}`)
                    .setTimestamp(), [new discord.AttachmentBuilder(image.data, { name: fileName })]);
            };

        } catch (error) {

            // Sends an error message to the console
            logger.error(error.stack);

        } finally {

            // Marks the synchronization as finished
            running = null;
        };
    })();
    await running;
};
