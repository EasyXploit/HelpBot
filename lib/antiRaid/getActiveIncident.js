// Function to get the incident that is active in the server (only one can be active at the same time), or null if there is none
export default async () => {

    // Looks for the active incidents, and returns the first one
    const incidents = await client.functions.db.getData('raid', null, { status: 'active' });
    return incidents && incidents.length > 0 ? incidents[0] : null;
};
