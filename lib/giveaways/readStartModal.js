// Stores how far in advance a giveaway can be scheduled, and its minimum and maximum duration, in milliseconds
const MAX_SCHEDULE = 60 * 86400000, MIN_DURATION = 60000, MAX_DURATION = 60 * 86400000;

// Function to read the form of the start of a giveaway (and its duration and its channel, if a scheduled giveaway is edited)
// Returns the start (or nothing, if it is published at once), the duration and the channel, or the error to show
export default async (modalInteraction, { editing = false } = {}) => {

    // Stores the translations
    const locale = client.locale.lib.giveaways.startModal;

    // Stores the written start
    const startText = modalInteraction.fields.getTextInputValue('start').trim();

    // Stores the time until the start, if it was written as a duration (like "2h" or "1d")
    const delay = startText ? await client.functions.giveaways.parseDuration(startText) : 0;

    // Stores the moment of the start (none if it is published at once), from the duration or from the written date
    const startTimestamp = !startText ? null : delay > 0 ? Date.now() + delay : await client.functions.utils.dateTime.parse(startText);

    // Returns an error if it is not valid, it has already passed or it is too far away
    if ((startText || editing) && (!startTimestamp || startTimestamp <= Date.now() || startTimestamp > Date.now() + MAX_SCHEDULE)) return { error: await client.functions.utils.parseLocale(locale.invalidStart, { maximum: client.functions.utils.formatDuration(MAX_SCHEDULE), timeZone: await client.functions.utils.dateTime.getTimeZone() }) };

    // Returns the start, if a scheduled giveaway is not edited
    if (!editing) return { startTimestamp: startTimestamp };

    // Stores the duration in milliseconds
    const duration = await client.functions.giveaways.parseDuration(modalInteraction.fields.getTextInputValue('duration'));

    // Returns an error if it is not valid
    if (duration < MIN_DURATION || duration > MAX_DURATION) return { error: await client.functions.utils.parseLocale(locale.invalidDuration, { maximum: client.functions.utils.formatDuration(MAX_DURATION) }) };

    // Stores the chosen channel
    const channel = (modalInteraction.fields.getSelectedChannels('channel') || new Map()).values().next().value;

    // Returns the start, the duration and the channel (if one was chosen)
    return { startTimestamp: startTimestamp, duration: duration, channelId: channel ? channel.id : null };
};
