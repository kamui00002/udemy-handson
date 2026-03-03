import { getBase64File } from "@/util/extra-1/blob";
import { getItemsByVector, type CosmosRagItem } from "@/util/extra-1/cosmos";
import { getChatCompletions, getEmbedding } from "@/util/extra-1/openai-extra-shrkm";
import { NextRequest } from "next/dist/server/web/spec-extension/request";
import { NextResponse } from "next/dist/server/web/spec-extension/response";

export const POST = async (request: NextRequest) => {
    try{

        const body = (await request.json()) as { message?: string };
        const message = typeof body.message === 'string' ? body.message : '';

        console.log('🚀 RAG-extra用のAPIルート', message);

        console.log('🚀 Get embedding from Azure OpenAI.');
        const embeddedMessage = await getEmbedding(message);

        console.log('🚀 Search vector from Azure Cosmos DB.');
        const cosmosItems: CosmosRagItem[] = await getItemsByVector(embeddedMessage);

        console.log('🚀Create system message and image_content.');
        let systemMessage =
            'あなたが持っている知識は使ってはいけません、「検索結果」と同じ画像の情報のみを使い回答しなさい。分からない場合は「分かりません。」と回答しなさい。';

        systemMessage += '#検索結果\n';

        let images: string[] = [];
        for (const item of cosmosItems) {
            const result = item as CosmosRagItem;
            systemMessage +=
                '## ' +
                (cosmosItems.indexOf(item) + 1) +
                ')\n' +
                result.content +
                '\n\n';

            if (result.is_contain_image === true && result.image_blob_path) {
                const image = await getBase64File(result.image_blob_path);
                images.push(image);
            }
        }

        console.log('🚀systemMessage:', systemMessage);

        const result = await getChatCompletions(systemMessage, message, images);
        const aiMessage = result[0]?.message?.content ?? '';

        return NextResponse.json({ aiMessage }, { status: 200 });

    } catch (error: unknown) {
        let errMessage = "エラーが発生しました";
        if (error instanceof Error) {
            errMessage = error.message;
        } else if (typeof error === "object" && error !== null && "message" in error) {
            errMessage = String((error as { message: unknown }).message);
        } else if (typeof error === "object" && error !== null && "code" in error) {
            const e = error as { code?: string; message?: string };
            errMessage = e.message ? `${e.code}: ${e.message}` : String(e.code ?? "Unknown");
        } else if (typeof error === "string") {
            errMessage = error;
        }
        console.error("/api/rag-extra-1 error:", error);
        return NextResponse.json({ aiMessage: errMessage }, { status: 500 });
    }
}

export const dynamic = 'force-dynamic';