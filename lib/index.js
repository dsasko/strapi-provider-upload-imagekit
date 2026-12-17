const ImageKit = require('@imagekit/nodejs');

const { toFile } = ImageKit;

module.exports = {
    init: config => {
        const uploadFolder = config.params?.folder || '/';

        const client = new ImageKit({
            // Falls back to the IMAGEKIT_PRIVATE_KEY environment variable when not set
            privateKey: config.privateKey,
        });

        const upload = async file => {
            const fileName = `${file.hash}${file.ext}`;

            try {
                // The SDK accepts streams directly, but a Buffer has to be wrapped in a File
                const fileData = file.stream || await toFile(file.buffer, fileName, { type: file.mime });

                const { fileId, url } = await client.files.upload({
                    file: fileData,
                    fileName,
                    folder: uploadFolder,
                    useUniqueFileName: false,
                });

                file.url = url;
                file.provider_metadata = { fileId };

                strapi.log.info(`File uploaded. ID: ${fileId}`);

                delete file.buffer;
            } catch (error) {
                strapi.log.error(`Unable to upload file: ${error.message}`);
                throw error;
            }
        };

        const deleteFile = async file => {
            const fileId = file?.provider_metadata?.fileId;

            if (!fileId) {
                strapi.log.warn('File ID not found. Skipping deletion.');
                return;
            }

            try {
                await client.files.delete(fileId);
                strapi.log.info(`File deleted. ID: ${fileId}`);
            } catch (error) {
                if (error.status === 404) {
                    strapi.log.warn(`File not found. Proceeding with deletion. ID: ${fileId}`);
                } else {
                    // Not rethrown: Strapi would otherwise refuse to remove the media entry
                    strapi.log.error(`Unable to delete file. ID: ${fileId}. ${error.message}`);
                }
            }
        };

        return {
            upload,
            uploadStream: upload,
            delete: deleteFile,
        };
    },
};
