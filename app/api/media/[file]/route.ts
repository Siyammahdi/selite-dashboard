import { NextResponse } from "next/server";
import { isValidMediaFilename, mediaMimeType, readMediaFile } from "@/lib/media-storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;
  if (!isValidMediaFilename(file)) {
    return NextResponse.json({ error: "Invalid file" }, { status: 400 });
  }

  const buffer = await readMediaFile(file);
  if (!buffer) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mediaMimeType(file),
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
