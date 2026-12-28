// Function to add the activity of a member (messages sent or time in voice channels, in milliseconds) to its activity of the current day
export default async (userId, { messages = 0, voiceTime = 0 } = {}) => {

    // Loads the model of the daily activity
    const DailyActivity = (await import('../../models/data/dailyActivity.js')).default;

    // Adds the activity to the one of the current day of the member, creating it if it is the first one of the day
    await DailyActivity.updateOne({ userId: userId, day: await client.functions.utils.dateTime.getDayKey(Date.now()) }, { $inc: { messages: messages, voiceTime: voiceTime } }, { upsert: true });
};
