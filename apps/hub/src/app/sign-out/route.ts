import { getAuth } from "@/auth";

export async function POST(request: Request) {
  const { headers } = await getAuth().api.signOut({ headers: request.headers, returnHeaders: true });
  headers.set("location", "/");
  return new Response(null, { status: 303, headers });
}
