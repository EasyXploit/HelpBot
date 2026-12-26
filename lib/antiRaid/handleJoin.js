// Stores the last joins that count for the detection, in memory, as only the ones of the window are needed
const recentJoins = [];

// Stores the usual amount of joins per hour, and when it was calculated (as it is only calculated again every few minutes)
const usualJoins = { perHour: null, calculatedTimestamp: 0 };

// Stores the last hour whose old counts were deleted
let lastCleanedHour = null;

// Stores the queue of joins, so they are handled one after another (and two joins do not start two incidents at the same time)
let queue = Promise.resolve();

// Function to get the model of the joins of each hour
async function getJoinCountModel() {

    // Imports the model and returns it
    return (await import('../../models/data/joinCount.js')).default;
};

// Function to count a join in the joins of its hour, deleting the counts older than a week
async function countJoin(now) {

    // Stores the model
    const JoinCount = await getJoinCountModel();

    // Stores the hour of the join
    const hour = Math.floor(now / 3600000);

    // Adds the join to the count of its hour
    await JoinCount.updateOne({ hour: hour }, { $inc: { count: 1 } }, { upsert: true });

    // Deletes the counts older than a week, once per hour
    if (lastCleanedHour !== hour) {

        // Deletes the counts older than a week
        await JoinCount.deleteMany({ hour: { $lt: hour - 168 } });

        // Stores the hour of the cleaning
        lastCleanedHour = hour;
    };
};

// Function to get the usual amount of joins per hour, from the counts of the last week (or null if there is less than a day of history)
async function getUsualJoinsPerHour(now) {

    // Returns the stored amount if it was calculated less than 5 minutes ago
    if (now - usualJoins.calculatedTimestamp < 300000) return usualJoins.perHour;

    // Stores the model
    const JoinCount = await getJoinCountModel();

    // Stores the current hour
    const hour = Math.floor(now / 3600000);

    // Looks for the counts of the previous hours of the last week
    const counts = await JoinCount.find({ hour: { $gte: hour - 168, $lt: hour } });

    // Stores the amount of hours since the first count
    const hours = counts.length > 0 ? hour - Math.min(...counts.map(count => count.hour)) : 0;

    // Stores the total of joins
    const total = counts.reduce((sum, count) => sum + count.count, 0);

    // Stores the average per hour (only if there is at least a day of history)
    usualJoins.perHour = hours >= 24 ? total / hours : null;

    // Stores when it was calculated
    usualJoins.calculatedTimestamp = now;

    // Returns the average
    return usualJoins.perHour;
};

// Function to apply the configured action to an account that joined during a wave, which returns "false" if the account was kicked
async function applyJoinAction(member, config, raidId) {

    // Stores the reason of the action
    const reason = await client.functions.utils.parseLocale(client.locale.lib.antiRaid.joinActionReason, { raidId: raidId });

    try {

        // If the accounts have to be kicked, and the bot can kick it
        if (config.joinAction === 'kick' && member.kickable) {

            // Makes sure that the records cache exists
            if (!client.loggingCache) client.loggingCache = {};

            // Creates an entry in the records cache, so the kick is not recorded one by one (the incident shows them)
            client.loggingCache[member.id] = { action: 'kick', executor: client.user.id, reason: reason, quiet: true };

            // Kicks it
            await member.kick(reason);

            // Returns that it was kicked
            return false;
        };

        // If the accounts have to be isolated, and the bot can do it, isolates it (without recording it one by one)
        if (config.joinAction === 'timeout' && member.moderatable) await client.functions.moderation.timeoutMember(member, { moderator: client.user, duration: config.joinTimeoutDuration, reason: reason, quiet: true });

    } catch (error) {

        // Deletes the entry of the records cache
        if (client.loggingCache) delete client.loggingCache[member.id];

        // Warns through the console
        logger.warn(`The action against the account ${member.user.tag} (${member.id}), which joined during a wave, could not be applied: ${error.message}`);
    };

    // Returns that it was not kicked
    return true;
};

// Function to handle a join, which counts it, detects the waves and adds it to the active incident, and returns the members to which the action of the waves has to be applied
async function handle(member) {

    // Stores the settings of the system
    const config = await client.functions.db.getConfig('moderation.antiRaid');

    // Stores the current moment
    const now = Date.now();

    // Looks for the active incident
    let incident = await client.functions.antiRaid.getActiveIncident();

    // Stores the accounts to which the action of the waves has to be applied
    const affected = [];

    // Counts the join in the usual joins, unless a wave is going on (so the waves do not raise what is usual)
    if (!incident || !incident.waveDetected) await countJoin(now);

    // Stores the maximum age of the accounts, in milliseconds
    const maxAge = config.maxAccountAge * 86400000;

    // Stores whether the account is new enough to count for the waves (and to receive their action)
    const counts = maxAge === 0 || now - member.user.createdTimestamp < maxAge;

    // If the waves have to be detected
    if (config.enabled) {

        // Adds the join to the recent joins, if the account counts
        if (counts) recentJoins.push({ timestamp: now, member: member });

        // Removes the joins that are out of the window
        while (recentJoins.length > 0 && recentJoins[0].timestamp < now - config.windowSeconds * 1000) recentJoins.shift();

        // Stores the usual joins per hour
        const usualPerHour = await getUsualJoinsPerHour(now);

        // Stores the amount of joins needed for a wave, which is the minimum, or the usual joins of a window multiplied by the configured times if they are more
        const threshold = Math.max(config.minJoins, usualPerHour === null ? 0 : Math.ceil(config.multiplier * usualPerHour * config.windowSeconds / 3600));

        // If there are enough joins in the window, there is a wave going on
        if (recentJoins.length >= threshold) {

            // If there is no active incident, starts one with the accounts of the window, which will also receive the action of the waves
            if (!incident) {

                // Starts the incident
                incident = await client.functions.antiRaid.startIncident('raid', { moderator: client.user, members: recentJoins.map(join => join.member), waveJoins: recentJoins.length });

                // Adds the accounts of the window to the affected ones
                affected.push(...recentJoins.map(join => join.member));

            // If there is an active lockdown without a wave, marks that a wave was detected, adds the accounts of the window and records it
            } else if (!incident.waveDetected) {

                // Marks that a wave was detected
                incident.waveDetected = true;

                // Stores the amount of joins of the wave
                incident.waveJoins = recentJoins.length;

                // Stores when the last wave happened
                incident.lastWaveTimestamp = now;

                // Adds the accounts of the window that are not in the incident yet
                for (const join of recentJoins) if (!incident.members.some(entry => entry.userId === join.member.id)) incident.members.push(client.functions.antiRaid.toEntry(join.member));

                // Saves the incident
                await incident.save();

                // Updates its message, mentioning the configured roles and members
                await client.functions.antiRaid.updateCard(incident, { mention: true });

                // Sends the record of the wave
                await client.functions.antiRaid.sendRecord('raidDetected', incident);

                // Adds the accounts of the window to the affected ones
                affected.push(...recentJoins.map(join => join.member));

            // If the wave was already detected, stores that it is still going on
            } else {

                // Stores when the last wave happened
                incident.lastWaveTimestamp = now;

                // Saves the incident
                await incident.save();
            };
        };
    };

    // If there is an active incident
    if (incident) {

        // Adds the account to it, if it is not already there, and updates its message after a moment (so it is not edited with every join)
        if (!incident.members.some(entry => entry.userId === member.id)) {

            // Adds the account
            incident.members.push(client.functions.antiRaid.toEntry(member));

            // Saves the incident
            await incident.save();

            // Updates its message after a moment
            client.functions.antiRaid.updateCard(incident, { delayed: true });
        };

        // If a wave was detected, the action of the waves is also applied to the account, if it counts for the waves
        if (incident.waveDetected && counts && !affected.includes(member)) affected.push(member);
    };

    // Returns the accounts to which the action has to be applied, and the incident
    return { affected: affected, incident: incident, config: config };
};

// Function to handle the join of a member, which returns "false" if it was kicked
export default async (member) => {

    // Omits the bots, and the joins when the moderation module is disabled
    if (member.user.bot || !await client.functions.db.getConfig('system.modules.moderation')) return true;

    // Handles the join after the previous ones
    const result = queue.then(() => handle(member));

    // Waits for the next join even if this one fails
    queue = result.catch(() => null);

    // Stores the result of the join
    const { affected, incident, config } = await result;

    // Aborts if the action does not have to be applied
    if (affected.length === 0 || config.joinAction === 'none') return true;

    // Applies the action to the other accounts
    for (const otherMember of affected.filter(affectedMember => affectedMember.id !== member.id)) await applyJoinAction(otherMember, config, incident.raidId);

    // Applies the action to this one, returning whether it remains in the server
    return affected.some(affectedMember => affectedMember.id === member.id) ? await applyJoinAction(member, config, incident.raidId) : true;
};
