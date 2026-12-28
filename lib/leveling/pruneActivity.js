// Stores how many days of activity are kept, which is also the longest period that the requirements of the giveaways can count
export const KEPT_DAYS = 90;

// Function to delete the activity of the days that are no longer kept, so the database does not grow without limit
export default async () => {

    try {

        // Loads the model of the daily activity
        const DailyActivity = (await import('../../models/data/dailyActivity.js')).default;

        // Deletes the activity of the days before the kept ones
        await DailyActivity.deleteMany({ day: { $lt: await client.functions.utils.dateTime.getDayKey(Date.now() - (KEPT_DAYS - 1) * 86400000) } });

    } catch (error) {

        // Logs the error
        logger.error(error.stack);
    };
};
