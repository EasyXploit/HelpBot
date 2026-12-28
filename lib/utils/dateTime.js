// Function to get the time zone in which the dates are written and the repetitions are scheduled, which is the configured one, or the one of the system where the bot runs
async function getTimeZone() {

    // Stores the configured time zone
    const configured = await client.functions.db.getConfig('system.timeZone');

    // Returns it, or the one of the system if none is configured
    return configured && configured.length > 0 ? configured : Intl.DateTimeFormat().resolvedOptions().timeZone;
};

// Function to check if a time zone exists (like "Europe/Madrid")
function isValidTimeZone(timeZone) {

    try {

        // Formats a date in the time zone, which fails if it does not exist
        new Intl.DateTimeFormat('en-US', { timeZone: timeZone });

        // Returns that it exists
        return true;

    } catch (error) {

        // Returns that it does not exist
        return false;
    };
};

// Function to get the parts of the date and the time of a moment in a time zone (year, month, day, hours and minutes)
function getParts(timestamp, timeZone) {

    // Stores the parts of the moment in the time zone
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(timestamp)).map(part => [part.type, parseInt(part.value)]));

    // Returns them
    return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute, second: parts.second };
};

// Function to convert a date and a time of a time zone into a moment, taking its offset (and its daylight saving time) into account
function toTimestamp(year, month, day, hour, minute, timeZone) {

    // Stores the moment as if the time zone was UTC
    const asUTC = Date.UTC(year, month - 1, day, hour, minute);

    // Function to get the offset of the time zone in a moment
    const getOffset = timestamp => {

        // Stores the parts of the moment in the time zone
        const parts = getParts(timestamp, timeZone);

        // Returns the difference between them and the moment
        return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(timestamp / 1000) * 1000;
    };

    // Stores a first approximation of the moment
    const approximation = asUTC - getOffset(asUTC);

    // Returns the moment, correcting it with the offset of the approximation (in case it is on the other side of a change of time)
    return asUTC - getOffset(approximation);
};

// Function to read a date and a time written like "05/01/2027 20:00" in the time zone of the bot, which returns the moment, or nothing if it is not written correctly
async function parse(text) {

    // Stores the parts of the text
    const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/.exec(`${text}`.trim());

    // Returns nothing if it is not written correctly
    if (!match) return null;

    // Stores the parts as numbers
    const [day, month, year, hour, minute] = match.slice(1).map(part => parseInt(part));

    // Returns nothing if any part is out of range
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;

    // Returns nothing if the day does not exist in that month
    if (day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;

    // Returns the moment in the time zone of the bot
    return toTimestamp(year, month, day, hour, minute, await getTimeZone());
};

// Function to add days, weeks or months to a moment, keeping the same time of the day in the time zone of the bot (even across a change of time)
// When a month does not have the day (like the 31st), the last day of the month is used
async function addInterval(timestamp, unit, amount) {

    // Stores the time zone
    const timeZone = await getTimeZone();

    // Stores the parts of the moment
    const parts = getParts(timestamp, timeZone);

    // If months have to be added
    if (unit === 'month') {

        // Stores the month and the year of the result
        const totalMonths = parts.year * 12 + (parts.month - 1) + amount;

        // Stores the year
        const year = Math.floor(totalMonths / 12);

        // Stores the month
        const month = totalMonths % 12 + 1;

        // Returns the moment, with the last day of the month if it does not have the day
        return toTimestamp(year, month, Math.min(parts.day, new Date(Date.UTC(year, month, 0)).getUTCDate()), parts.hour, parts.minute, timeZone);
    };

    // Stores the date of the result, adding the days (or the weeks as days)
    const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + amount * (unit === 'week' ? 7 : 1)));

    // Returns the moment
    return toTimestamp(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), parts.hour, parts.minute, timeZone);
};

// Function to write a moment like "05/01/2027 20:00" in the time zone of the bot, so it can be read again with the parsing function
async function format(timestamp) {

    // Stores the parts of the moment
    const parts = getParts(timestamp, await getTimeZone());

    // Function to write a number with two digits
    const pad = number => `${number}`.padStart(2, '0');

    // Returns the text
    return `${pad(parts.day)}/${pad(parts.month)}/${parts.year} ${pad(parts.hour)}:${pad(parts.minute)}`;
};

// Function to get the day of a moment in the time zone of the bot (like "2027-01-05"), which can be compared as text to know which day is earlier
async function getDayKey(timestamp) {

    // Stores the parts of the moment
    const parts = getParts(timestamp, await getTimeZone());

    // Returns the day
    return `${parts.year}-${`${parts.month}`.padStart(2, '0')}-${`${parts.day}`.padStart(2, '0')}`;
};

// Exports the functions
export default { getTimeZone, isValidTimeZone, getParts, toTimestamp, parse, format, addInterval, getDayKey };
