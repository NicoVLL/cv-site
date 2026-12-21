// The pages are static, so they only show what built them. This runs on every
// request and shows what is serving the Site.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ bun: process.versions.bun ?? null });
}
