// Function to know which image has to be used in a place, and why: the one chosen by hand, the one of a range of dates, or the default one
export default (targetConfig, now = Date.now()) => {

    // Uses the image chosen by hand, if it has not reached its end
    if (targetConfig.manualImageId && (!targetConfig.manualUntilTimestamp || targetConfig.manualUntilTimestamp > now)) return { imageId: targetConfig.manualImageId, source: 'manual' };

    // Stores the current day of the year as a number like the ranges ("MMDD")
    const date = new Date(now);
    const today = (date.getMonth() + 1) * 100 + date.getDate();
    const toNumber = text => parseInt(text.replace('-', ''));

    // Function to know the length of a range in days, so the shortest one wins when several overlap
    const toDate = (text, year) => new Date(year, Math.floor(toNumber(text) / 100) - 1, toNumber(text) % 100);
    const length = schedule => {
        const start = toDate(schedule.start, 2001);
        let end = toDate(schedule.end, 2001);
        if (end < start) end = toDate(schedule.end, 2002);
        return end - start;
    };

    // Stores the ranges that include today (the ones that go from one year to the next include the days at the end and at the beginning of the year)
    const active = (targetConfig.schedules || []).filter(schedule => {
        const start = toNumber(schedule.start), end = toNumber(schedule.end);
        return start <= end ? today >= start && today <= end : today >= start || today <= end;
    }).sort((a, b) => length(a) - length(b));

    // Uses the image of the shortest range, if any
    if (active.length > 0) return { imageId: active[0].imageId, source: 'schedule', schedule: active[0] };

    // Uses the default image, if any
    if (targetConfig.defaultImageId) return { imageId: targetConfig.defaultImageId, source: 'default' };

    // Returns that no image has to be used, so the current one is kept
    return { imageId: null, source: null };
};
