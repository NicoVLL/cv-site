import { getAuth } from "@/auth";

export async function POST() {
  const { headers, response } = await getAuth().api.signInSocial({
    body: { provider: "google", callbackURL: "/" },
    returnHeaders: true,
  });
  headers.set("location", response.url!);
  return new Response(null, { status: 303, headers });
}
