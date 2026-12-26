// Function to know which image has to be used in a place, and why: the one chosen by hand, the one of a range of dates, or the default one
export default (targetConfig, now = Date.now()) => {

    // Uses the image chosen by hand, if it has not reached its end
    if (targetConfig.manualImageId && (!targetConfig.manualUntilTimestamp || targetConfig.manualUntilTimestamp > now)) return { imageId: targetConfig.manualImageId, source: 'manual' };

    // Stores the current date
    const date = new Date(now);

    // Stores the current day of the year as a number like the ranges ("MMDD")
    const today = (date.getMonth() + 1) * 100 + date.getDate();

    // Function to convert a day of a range to a number
    const toNumber = text => parseInt(text.replace('-', ''));

    // Function to convert a day of a range to a date of a year
    const toDate = (text, year) => new Date(year, Math.floor(toNumber(text) / 100) - 1, toNumber(text) % 100);

    // Function to know the length of a range in days, so the shortest one wins when several overlap
    const length = schedule => {

        // Stores the start of the range
        const start = toDate(schedule.start, 2001);

        // Stores the end of the range
        let end = toDate(schedule.end, 2001);

        // Moves the end to the next year, if the range goes from one year to the next
        if (end < start) end = toDate(schedule.end, 2002);

        // Returns the length of the range
        return end - start;
    };

    // Stores the ranges that include today (the ones that go from one year to the next include the days at the end and at the beginning of the year)
    const active = (targetConfig.schedules || []).filter(schedule => {

        // Stores the start and the end of the range
        const start = toNumber(schedule.start), end = toNumber(schedule.end);

        // Returns whether today is inside the range
        return start <= end ? today >= start && today <= end : today >= start || today <= end;
    }).sort((a, b) => length(a) - length(b));

    // Uses the image of the shortest range, if any
    if (active.length > 0) return { imageId: active[0].imageId, source: 'schedule', schedule: active[0] };

    // Uses the default image, if any
    if (targetConfig.defaultImageId) return { imageId: targetConfig.defaultImageId, source: 'default' };

    // Returns that no image has to be used, so the current one is kept
    return { imageId: null, source: null };
};
