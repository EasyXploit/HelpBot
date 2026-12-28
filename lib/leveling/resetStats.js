// Function to reset the daily activity of a member (its messages, its time in voice channels, or both), depending on the statistics that are reset
async function resetDailyActivity(userId, statistics) {

    // Stores the fields of the daily activity that are reset
    const fields = [statistics.includes('messagesCount') ? 'messages' : null, statistics.includes('aproxVoiceTime') ? 'voiceTime' : null].filter(Boolean);

    // Aborts if none of them is reset
    if (fields.length === 0) return;

    // Loads the model of the daily activity
    const DailyActivity = (await import('../../models/data/dailyActivity.js')).default;

    // Resets those fields of all the days of the member
    await DailyActivity.updateMany({ userId: userId }, { $set: Object.fromEntries(fields.map(field => [field, 0])) });
};

// Function to reset the statistics of a member (all of them, or only the provided ones), keeping the rest of its profile, like the warnings history
// The profile is only deleted if all its statistics are reset and it has no warnings, as nothing else would be lost
export default async (userId, statistics = ['experience', 'level', 'aproxVoiceTime', 'messagesCount']) => {

    // Stores the member's profile
    const memberProfile = await client.functions.db.getData('profile', userId);

    // Aborts if it does not exist
    if (!memberProfile) return;

    // Stores whether the member has warnings
    const hasWarnings = memberProfile.moderationLog && memberProfile.moderationLog.warnsHistory && memberProfile.moderationLog.warnsHistory.length > 0;

    // Stores the statistics that will not be reset
    const remainingStatistics = ['experience', 'level', 'aproxVoiceTime', 'messagesCount'].filter(statistic => !statistics.includes(statistic) && memberProfile.stats[statistic] > 0);

    // If nothing else would remain in the profile, deletes it, and its daily activity
    if (!hasWarnings && remainingStatistics.length === 0) {

        // Deletes the profile
        await client.functions.db.delData('profile', userId);

        // Resets its daily activity
        return await resetDailyActivity(userId, statistics);
    };

    // Resets the provided statistics
    await client.functions.db.setData('profile', userId, { $set: Object.fromEntries(statistics.map(statistic => [`stats.${statistic}`, 0])) });

    // Resets the daily activity of the provided statistics, so the recent activity is not counted either
    await resetDailyActivity(userId, statistics);
};
