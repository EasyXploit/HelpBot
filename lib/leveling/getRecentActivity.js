// Function to get the activity of a member in the last days (the current day included), which returns the messages sent and the time in voice channels (in milliseconds)
export default async (userId, days) => {

    // Loads the model of the daily activity
    const DailyActivity = (await import('../../models/data/dailyActivity.js')).default;

    // Stores the first day that is counted
    const firstDay = await client.functions.utils.dateTime.getDayKey(Date.now() - (days - 1) * 86400000);

    // Looks for the activity of the member on those days
    const activity = await DailyActivity.find({ userId: userId, day: { $gte: firstDay } });

    // Returns the sum of the activity of those days
    return activity.reduce((total, entry) => ({ messages: total.messages + entry.messages, voiceTime: total.voiceTime + entry.voiceTime }), { messages: 0, voiceTime: 0 });
};
