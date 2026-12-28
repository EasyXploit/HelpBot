// Function to convert a duration written by a member (like "1d 12h" or "30m") to milliseconds, which returns 0 if it is not written correctly
export default async (text) => {

    // Removes the spaces around it
    const trimmed = `${text || ''}`.trim();

    // Returns 0 if it is not written correctly
    if (!/^(\d+\s*[smhd]\s*)+$/i.test(trimmed)) return 0;

    // Returns the duration in milliseconds
    return await client.functions.utils.magnitudesToMs(trimmed.replace(/(\d+)\s*([smhd])/gi, '$1$2 ').trim().split(/\s+/));
};
