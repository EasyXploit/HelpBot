// Function to get the images of a place (or of all of them), without their content, so the list is light
export default async (target) => {

    // Imports the model of the images
    const ImageModel = (await import('../../models/data/image.js')).default;

    // Returns the images, sorted by name
    return await ImageModel.find(target ? { target: target } : {}, { data: 0 }).sort({ name: 1 }).lean();
};
