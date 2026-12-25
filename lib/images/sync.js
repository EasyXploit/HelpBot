// Imports the places where the bot can put images
import { TARGETS } from './targets.js';

// Stores whether a synchronization is running, so two of them do not apply the same image at the same time
let running = null;

// Stores the images that Discord has not accepted yet for each place, as it limits how often they can be changed and makes the bot wait until it allows it
const waiting = {};

// Maximum time to wait for Discord to accept an image before leaving it pending (in milliseconds)
const APPLY_TIMEOUT = 15000;

// Function to store an image as applied to a place, and send a record of the change with the image
async function recordApplied(target, image, source) {

    // Stores the translations
    const locale = client.locale.lib.images;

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
            { name: locale.loggingEmbed.source, value: locale.loggingEmbed.reasons[source], inline: true }
        )
        .setImage(`attachment://${fileName}`)
        .setTimestamp(), [new discord.AttachmentBuilder(image.data, { name: fileName })]);
};

// Function to put in each place the image that it has to use, if it is not already there (or again, for the places in "force")
export default async ({ targets = Object.keys(TARGETS), force = [] } = {}) => {

    // Waits for the synchronization in progress, and then makes this one
    while (running) await running;
    running = (async () => {

        try {

            // Stores the settings and the current moment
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

                // Omits the place if Discord has not accepted this image yet (it is applied as soon as it allows it)
                if (waiting[target] === wanted.imageId) continue;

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

                // Applies the image (an animated one is uploaded even if the server cannot animate it yet, so it moves when it can)
                const applying = definition.apply(image.data);

                try {

                    // Waits for Discord to accept it, for a limited time (it makes the bot wait if the image has been changed too often)
                    const accepted = await Promise.race([applying.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), APPLY_TIMEOUT))]);

                    // If Discord has not accepted it yet, leaves it pending and stores it as applied when it does, so the synchronization does not get stuck
                    if (!accepted) {
                        logger.warn(`Discord has not accepted the image "${image.name}" for ${target} yet, probably because it has been changed too often, so it will be applied when it allows it`);
                        await client.functions.db.setConfig(`images.${target}.pendingReason`, 'rateLimited');
                        waiting[target] = image.imageId;
                        applying.then(async () => {
                            if (waiting[target] === image.imageId) delete waiting[target];
                            await recordApplied(target, image, wanted.source);
                            await client.functions.images.sync({ targets: [target] });
                        }).catch(async error => {
                            if (waiting[target] === image.imageId) delete waiting[target];
                            logger.warn(`The image "${image.name}" could not be applied to ${target}: ${error.message}`);
                            await client.functions.db.setConfig(`images.${target}.pendingReason`, 'error');
                        });
                        continue;
                    };

                } catch (error) {

                    // Records the error and omits the place, so it is tried again later
                    logger.warn(`The image "${image.name}" could not be applied to ${target}: ${error.message}`);
                    await client.functions.db.setConfig(`images.${target}.pendingReason`, 'error');
                    continue;
                };

                // Stores the image as applied, and sends the record
                await recordApplied(target, image, wanted.source);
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
