import {
    BlobServiceClient,
    StorageSharedKeyCredential,
} from "@azure/storage-blob";

export const getBase64File = async (file_path: string | unknown): Promise<string> => {
    const path = typeof file_path === 'string' ? file_path : '';
    if (!path) return Promise.reject(new Error('file_path must be a string'));
    return new Promise(async (resolve, reject) => {
        const sharedKeyCredential = new StorageSharedKeyCredential(
            process.env.AZURE_STORAGE_ACCOUNT_NAME!,
            process.env.AZURE_STORAGE_ACCOUNT_ACCESS_KEY!
        )
        const accountName = process.env.AZURE_STORAGE_ACCOUNT_NAME;
        if (!accountName) return reject(new Error('AZURE_STORAGE_ACCOUNT_NAME is not set'));
        const blobServiceClient = new BlobServiceClient(
            `https://${accountName}.blob.core.windows.net`,
            sharedKeyCredential
        )
        const containerClient = blobServiceClient.getContainerClient(
            process.env.AZURE_STORAGE_CONTAINER_NAME!
        )
        const blobClient = containerClient.getBlobClient(path)
        const downloadResponse = await blobClient.download(0)
        let encodedData = "";
        if (downloadResponse.readableStreamBody) {
            const download =await streamToBuffer(
                downloadResponse.readableStreamBody
            )
            const encodeData = download.toString('base64')
            resolve(encodeData)
        } else {
            reject("readableStreamBody is undefined")
        }
    })
}


async function streamToBuffer(readableStream: NodeJS.ReadableStream): Promise<any> {
    return new Promise((resolve, reject) => {
        const chunks: any[] = [];
        readableStream.on('data', (data) => {
            chunks.push(data instanceof Buffer ? data : Buffer.from(data));
        });
        readableStream.on("end", () => {
            resolve(Buffer.concat(chunks));
        });
        readableStream.on("error", reject);
        });
}