// Imports the necessary libraries
import zlib from 'zlib';    // Compression of the image data

// Stores the size of the bar, in pixels
const WIDTH = 600, HEIGHT = 12;

// Stores the images already generated, by their colors and the width of the positive part, so they are not generated again
const cache = new Map();

// Stores the table of the CRC32 checksums of the PNG chunks
const crcTable = Array.from({ length: 256 }, (value, index) => {

    // Stores the iterated value
    let crc = index;

    // Calculates its checksum
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xEDB88320 ^ (crc >>> 1) : crc >>> 1;

    // Returns it
    return crc >>> 0;
});

// Function to calculate the CRC32 checksum of a buffer
function crc32(buffer) {

    // Stores the initial checksum
    let crc = 0xFFFFFFFF;

    // Updates it with each byte
    for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xFF] ^ (crc >>> 8);

    // Returns the final checksum
    return (crc ^ 0xFFFFFFFF) >>> 0;
};

// Function to generate a chunk of a PNG image, with its type and its data
function chunk(type, data) {

    // Stores the length of the data
    const length = Buffer.alloc(4);

    // Writes it
    length.writeUInt32BE(data.length);

    // Stores the type and the data together, as the checksum is calculated from both
    const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);

    // Stores the checksum
    const checksum = Buffer.alloc(4);

    // Writes it
    checksum.writeUInt32BE(crc32(typeAndData));

    // Returns the chunk
    return Buffer.concat([length, typeAndData, checksum]);
};

// Function to convert a hexadecimal color (with or without "#") into its red, green and blue values
function toRGB(color) {

    // Stores the number of the color
    const value = parseInt(`${color}`.replace('#', ''), 16) || 0;

    // Returns its values
    return [(value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF];
};

// Function to generate the image of the bar of the votes of a suggestion, with the positive votes on the left and the negative ones on the right, which returns a PNG image
// If there are no votes, the whole bar has the neutral color
export default (positiveVotes, negativeVotes, { positiveColor, negativeColor, neutralColor }) => {

    // Stores the total of votes
    const total = positiveVotes + negativeVotes;

    // Stores the width of the positive part (-1 if there are no votes)
    const positiveWidth = total > 0 ? Math.round(WIDTH * positiveVotes / total) : -1;

    // Stores the key of the image in the cache
    const cacheKey = `${positiveColor}:${negativeColor}:${neutralColor}:${positiveWidth}`;

    // Returns the image from the cache, if it was already generated
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    // Stores the values of the colors
    const [positive, negative, neutral] = [toRGB(positiveColor), toRGB(negativeColor), toRGB(neutralColor)];

    // Generates a row of the image, which starts with the byte of its filter (none)
    const row = Buffer.alloc(1 + WIDTH * 3);

    // For each pixel of the row
    for (let x = 0; x < WIDTH; x++) {

        // Stores its color
        const [red, green, blue] = positiveWidth < 0 ? neutral : x < positiveWidth ? positive : negative;

        // Writes it
        row.set([red, green, blue], 1 + x * 3);
    };

    // Stores the header of the image (width, height, 8 bits per channel, RGB colors, and the default compression, filter and interlace methods)
    const header = Buffer.alloc(13);

    // Writes the width
    header.writeUInt32BE(WIDTH, 0);

    // Writes the height
    header.writeUInt32BE(HEIGHT, 4);

    // Writes the rest of the values
    header.set([8, 2, 0, 0, 0], 8);

    // Generates the image, repeating the row for each line
    const image = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
        chunk('IHDR', header),
        chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(HEIGHT).fill(row)))),
        chunk('IEND', Buffer.alloc(0))
    ]);

    // Stores it in the cache
    cache.set(cacheKey, image);

    // Returns the image
    return image;
};
